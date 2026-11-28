import Chat from '../Schema/Chatbot/ChatbotSchema.js';
import Airport from '../Schema/Flights/AirportsSchema.js';
import Flight from '../Schema/Flights/FlightSchema.js';
import Station from '../Schema/Trains/StationSchema.js';
import Train from '../Schema/Trains/TrainSchema.js';
import City from '../Schema/City/CitySchema.js';

import { handleFlightBookPostData } from '../controllers/flightBooking.js';
import { handleTrainBookPostData } from '../controllers/trainbooking.js';
import { handleHotelBookPostData } from '../controllers/hotelbooking.js';
import { handleCabBookPostData } from '../controllers/cabbooking.js';

import {
  extractFields,
  detectBookingType,
  getMissingFields,
  getFieldLabel,
  getFieldQuestion,
  parseSingleFieldAnswer,
  requiredFieldsMap,
} from '../utils/bookingHelper.js';

const SESSION_TTL_MS = 15 * 60 * 1000;
const pendingBookings = new Map();

const BOOKING_HANDLERS = {
  flight: handleFlightBookPostData,
  cab: handleCabBookPostData,
  train: handleTrainBookPostData,
  hotel: handleHotelBookPostData,
};

const CANCEL_WORDS = new Set(['cancel', 'stop', 'reset', 'exit', 'quit', 'nevermind', 'abort']);

const CHIP_OPTIONS = {
  category: {
    flight: ['One Way', 'Round Trip', 'Multi City'],
    cab: ['Out Station One Way', 'Out Station Round Trip', 'Airport Transfers', 'Hourly Rentals'],
    train: ['Book Train', 'OneWay', 'Tatkal'],
    hotel: ['Standard', 'Deluxe', 'Suite', 'Luxury'],
  },
  seatingClass: [
    'All Class',
    'Sleeper Class',
    'Third AC',
    'Second AC',
    'First AC',
    'Second Seating',
    'Vistadome AC',
    'AC Chair Car',
  ],
  rooms: ['1', '2', '3', '4'],
};

const FALLBACK_CAB_LOCATIONS = [
  'Delhi',
  'Mumbai',
  'Bangalore',
  'Jaipur',
  'Goa',
  'Kolkata',
  'Chennai',
  'Hyderabad',
  'Pune',
];

const FALLBACK_TRAINS = [
  { label: 'Jhansi Express', value: 'Jhansi Express' },
  { label: 'Chandigarh Express (15011)', value: 'Chandigarh Express' },
  { label: 'Lucknow Chandigarh SF Express (12231)', value: 'Lucknow Chandigarh SF Express' },
  { label: 'Bihar Sampark Kranti Express (12565)', value: 'Bihar Sampark Kranti Express' },
  { label: 'Saryu Yamuna Express (14650)', value: 'Saryu Yamuna Express' },
  { label: 'Dehradun Banaras Express (15120)', value: 'Dehradun Banaras Express' },
];

function getActiveSession(email) {
  const session = pendingBookings.get(email);
  if (!session) return null;
  if (Date.now() - session.updatedAt > SESSION_TTL_MS) {
    pendingBookings.delete(email);
    return null;
  }
  return session;
}

function mergeExtractedFields(existingFields, incomingFields) {
  const merged = { ...existingFields };
  for (const [key, value] of Object.entries(incomingFields)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'price' && value === 0 && merged.price) continue;
    if (key === 'numberOfTickets' && value === 1 && merged.numberOfTickets > 1) continue;
    merged[key] = value;
  }
  return merged;
}

function formatCapturedSummary(type, fields) {
  const required = requiredFieldsMap[type] || [];
  const parts = required
    .filter((key) => key !== 'email' && fields[key])
    .map((key) => `${getFieldLabel(key)}: ${fields[key]}`);
  return parts.join(', ');
}

function buildStepPrompt(type, fields, missing, prefixMessage = '') {
  const nextField = missing[0];
  const captured = formatCapturedSummary(type, fields);
  const missingLabels = missing.map(getFieldLabel).join(', ');
  const question = getFieldQuestion(type, nextField);

  const lines = [];
  if (prefixMessage) lines.push(prefixMessage);
  if (captured) lines.push(`✓ Captured: ${captured}`);
  lines.push(`Missing: ${missingLabels}`);
  lines.push(`\n👉 ${question}`);
  return lines.join('\n');
}

function buildSuccessSummary(type, fields) {
  const summary = formatCapturedSummary(type, fields);
  const extra =
    type === 'flight' && fields.flight ? `, Flight: ${fields.flight}` : '';
  return `✅ Great! Your ${type} booking is confirmed and stored in our system.\nDetails — ${summary}${extra}`;
}

/**
 * Builds form-style interactive input metadata (select, date, or chips) for the current missing field.
 */
async function getFieldInputConfig(type, field, fields = {}) {
  if (['departureDate', 'travelDate', 'checkinDate', 'checkoutDate'].includes(field)) {
    return { field, inputType: 'date' };
  }

  if (field === 'category') {
    const opts = CHIP_OPTIONS.category[type] || [];
    return {
      field,
      inputType: 'chips',
      options: opts.map((opt) => ({ label: opt, value: opt })),
    };
  }

  if (field === 'seatingClass') {
    return {
      field,
      inputType: 'chips',
      options: CHIP_OPTIONS.seatingClass.map((opt) => ({ label: opt, value: opt })),
    };
  }

  if (field === 'rooms') {
    return {
      field,
      inputType: 'chips',
      options: CHIP_OPTIONS.rooms.map((opt) => ({
        label: `${opt} ${opt === '1' ? 'Room' : 'Rooms'}`,
        value: opt,
      })),
    };
  }

  try {
    if (type === 'flight' && (field === 'fromCity' || field === 'destination')) {
      const airports = await Airport.find().select('name city code').sort({ name: 1 });
      const filtered = airports.filter((a) => field !== 'destination' || a.name !== fields.fromCity);
      if (filtered.length > 0) {
        return {
          field,
          inputType: 'select',
          placeholder: field === 'fromCity' ? 'Select departure airport...' : 'Select destination airport...',
          options: filtered.map((a) => ({
            label: `${a.name}${a.city ? ` (${a.city})` : ''}`,
            value: a.name,
          })),
        };
      }
    }

    if (type === 'train' && (field === 'fromCity' || field === 'destination')) {
      const stations = await Station.find().select('name location code').sort({ name: 1 });
      const filtered = stations.filter((s) => field !== 'destination' || s.name !== fields.fromCity);
      if (filtered.length > 0) {
        return {
          field,
          inputType: 'select',
          placeholder: field === 'fromCity' ? 'Select boarding station...' : 'Select destination station...',
          options: filtered.map((s) => ({
            label: `${s.name}${s.location ? ` (${s.location})` : ''}`,
            value: s.name,
          })),
        };
      }
    }

    if (type === 'train' && field === 'trainNumber') {
      const trains = await Train.find().select('name number').sort({ name: 1 });
      const options =
        trains.length > 0
          ? trains.map((t) => ({ label: `${t.name} (${t.number})`, value: t.name }))
          : FALLBACK_TRAINS;
      return {
        field,
        inputType: 'select',
        placeholder: 'Select a train...',
        options,
      };
    }

    if (type === 'hotel' && field === 'location') {
      const cities = await City.find().select('name').sort({ name: 1 });
      if (cities.length > 0) {
        return {
          field,
          inputType: 'select',
          placeholder: 'Select city...',
          options: cities.map((c) => ({ label: c.name, value: c.name })),
        };
      }
    }

    if (type === 'cab' && (field === 'fromCity' || field === 'destination')) {
      const [cities, airports] = await Promise.all([
        City.find().select('name').sort({ name: 1 }),
        Airport.find().select('name').sort({ name: 1 }),
      ]);
      const combined = [
        ...new Set([
          ...cities.map((c) => c.name),
          ...airports.map((a) => a.name),
          ...FALLBACK_CAB_LOCATIONS,
        ]),
      ].filter((loc) => field !== 'destination' || loc !== fields.fromCity);

      return {
        field,
        inputType: 'select',
        placeholder: field === 'fromCity' ? 'Select pickup location...' : 'Select drop location...',
        options: combined.map((loc) => ({ label: loc, value: loc })),
      };
    }
  } catch (err) {
    console.log('Input options lookup error:', err.message);
  }

  return null;
}

function getGeneralReply(prompt) {
  const lower = (prompt || '').toLowerCase();
  if (['hi', 'hello', 'hey'].some((word) => lower.includes(word))) {
    return (
      "Hi there! 👋 I'm your travel assistant.\n" +
      'Choose a service below or type what you want to book — I will guide you step-by-step with selectable options!'
    );
  }
  if (lower.includes('help') || lower.includes('what can you do')) {
    return (
      'Here is what I can do for you:\n' +
      '• Book Flights, Trains, Hotels, or Cabs\n' +
      '• Show dropdowns, date pickers, and category options for missing details\n' +
      '• Send a booking confirmation email once completed\n\n' +
      'Pick an option below to start, or type "cancel" anytime to stop.'
    );
  }
  if (lower.includes('booking') || lower.includes('trip')) {
    return 'You can view or cancel your existing bookings anytime from the "My Bookings" page in the menu!';
  }
  if (['thank you', 'thanks', 'bye', 'goodbye'].some((word) => lower.includes(word))) {
    return 'You’re welcome! Have a wonderful journey! ✈️';
  }
  return 'How can I help you today? Pick a booking option below or tell me your travel plan.';
}

const START_CHIPS_CONFIG = {
  field: 'bookingType',
  inputType: 'chips',
  options: [
    { label: '✈️ Book Flight', value: 'book a flight' },
    { label: '🚆 Book Train', value: 'book a train' },
    { label: '🏨 Book Hotel', value: 'book a hotel' },
    { label: '🚕 Book Cab', value: 'book a cab' },
  ],
};

async function resolveDefaultFlightDetails(fields) {
  if (fields.flight) return;
  try {
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const fromRegex = new RegExp(escapeRegex(fields.fromCity), 'i');
    const destRegex = new RegExp(escapeRegex(fields.destination), 'i');
    const [fromAirport, toAirport] = await Promise.all([
      Airport.findOne({ $or: [{ name: fromRegex }, { city: fromRegex }, { code: fromRegex }] }),
      Airport.findOne({ $or: [{ name: destRegex }, { city: destRegex }, { code: destRegex }] }),
    ]);
    if (fromAirport && toAirport) {
      const matchedFlight = await Flight.findOne({
        departureAirport: fromAirport._id,
        arrivalAirport: toAirport._id,
      });
      if (matchedFlight) {
        fields.flight = matchedFlight.airline;
        if (!fields.price) fields.price = matchedFlight.price;
      }
    }
  } catch (lookupErr) {
    console.log('Flight lookup fallback error:', lookupErr.message);
  }
  if (!fields.flight) {
    fields.flight = 'Standard Flight';
  }
}

async function executeBooking(type, fields) {
  if (type === 'flight') {
    await resolveDefaultFlightDetails(fields);
  }
  const handler = BOOKING_HANDLERS[type];
  const bookingReq = { body: fields };
  const dummyRes = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
  };

  await handler(bookingReq, dummyRes);
  if (dummyRes.statusCode === 201 || dummyRes.statusCode === 200) {
    return { ok: true, reply: buildSuccessSummary(type, fields) };
  }
  return { ok: false, reply: dummyRes.data?.message || 'Booking failed. Please try again.' };
}

export async function chatbot(req, res) {
  const { prompt = '', email, reset } = req.body;
  const trimmedPrompt = String(prompt).trim();

  if (reset && email) {
    pendingBookings.delete(email);
    return res.json({
      reply: 'Chat reset! Pick a service below or tell me how I can help you today.',
      inputConfig: START_CHIPS_CONFIG,
      bookingInProgress: false,
    });
  }

  const detectedType = detectBookingType(trimmedPrompt);

  if (!email) {
    if (detectedType) {
      return res.status(401).json({
        reply: `⚠️ Please sign in first before booking a ${detectedType}.`,
      });
    }
    return res.json({
      reply: `${getGeneralReply(trimmedPrompt)}\n\n(Sign in to start a booking!)`,
      inputConfig: START_CHIPS_CONFIG,
    });
  }

  const existingSession = getActiveSession(email);

  if (existingSession && CANCEL_WORDS.has(trimmedPrompt.toLowerCase())) {
    pendingBookings.delete(email);
    const reply = `No problem, I've cancelled your ${existingSession.type} booking. How else can I help you?`;
    await Chat.create({ email, prompt: trimmedPrompt, reply });
    return res.json({ reply, inputConfig: START_CHIPS_CONFIG, bookingInProgress: false });
  }

  let activeType = null;
  let fields = null;
  let prefixMessage = '';

  if (existingSession && (!detectedType || detectedType === existingSession.type)) {
    activeType = existingSession.type;
    const extracted = extractFields(trimmedPrompt, email);
    fields = mergeExtractedFields(existingSession.fields, extracted);

    if (existingSession.awaitingField && !fields[existingSession.awaitingField]) {
      const { value, error } = parseSingleFieldAnswer(existingSession.awaitingField, trimmedPrompt);
      if (error) {
        const reply = `${error}\n\n👉 ${getFieldQuestion(activeType, existingSession.awaitingField)}`;
        const inputConfig = await getFieldInputConfig(
          activeType,
          existingSession.awaitingField,
          fields
        );
        await Chat.create({ email, prompt: trimmedPrompt, reply });
        return res.json({
          reply,
          awaitingField: existingSession.awaitingField,
          inputConfig,
          bookingInProgress: true,
        });
      }
      fields[existingSession.awaitingField] = value;
      prefixMessage = `Got it (${getFieldLabel(existingSession.awaitingField)}: ${value})!`;
    }
  } else if (detectedType) {
    activeType = detectedType;
    fields = extractFields(trimmedPrompt, email);
    prefixMessage = `Sure, let's book your ${activeType}!`;
  }

  if (activeType) {
    const missing = getMissingFields(activeType, fields);
    if (missing.length > 0) {
      pendingBookings.set(email, {
        type: activeType,
        fields,
        awaitingField: missing[0],
        updatedAt: Date.now(),
      });
      const reply = buildStepPrompt(activeType, fields, missing, prefixMessage);
      const inputConfig = await getFieldInputConfig(activeType, missing[0], fields);
      await Chat.create({ email, prompt: trimmedPrompt, reply });
      return res.json({
        reply,
        missingFields: missing,
        awaitingField: missing[0],
        inputConfig,
        bookingInProgress: true,
      });
    }

    let reply;
    try {
      const result = await executeBooking(activeType, fields);
      reply = result.reply;
      if (result.ok) {
        pendingBookings.delete(email);
      }
    } catch (err) {
      reply = `Booking failed: ${err.message}`;
    }

    await Chat.create({ email, prompt: trimmedPrompt, reply });
    return res.json({
      reply,
      inputConfig: START_CHIPS_CONFIG,
      bookingInProgress: Boolean(getActiveSession(email)),
    });
  }

  const reply = getGeneralReply(trimmedPrompt);
  await Chat.create({ email, prompt: trimmedPrompt, reply });
  return res.json({ reply, inputConfig: START_CHIPS_CONFIG, bookingInProgress: false });
}

/**
 * Reports whether the user has an in-progress booking session so drafts survive accidental refreshes.
 */
export async function getChatbotSession(req, res) {
  const { email } = req.query;
  if (!email) {
    return res.json({ active: false });
  }
  const session = getActiveSession(email);
  if (!session) {
    return res.json({ active: false });
  }
  const inputConfig = await getFieldInputConfig(
    session.type,
    session.awaitingField,
    session.fields
  );
  return res.json({
    active: true,
    type: session.type,
    awaitingField: session.awaitingField,
    inputConfig,
  });
}
