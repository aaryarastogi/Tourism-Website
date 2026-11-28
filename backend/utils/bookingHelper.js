export const requiredFieldsMap = {
  flight: ['email', 'fromCity', 'destination', 'departureDate', 'category'],
  cab: ['email', 'fromCity', 'destination', 'departureDate', 'category'],
  train: ['email', 'fromCity', 'destination', 'travelDate', 'trainNumber', 'seatingClass', 'category'],
  hotel: ['email', 'location', 'checkinDate', 'checkoutDate', 'rooms', 'category']
};

export const FIELD_META = {
  fromCity: {
    label: 'Departure city/airport/station',
    question: 'Where are you departing from? (e.g., Delhi or Indira Gandhi International Airport)',
  },
  destination: {
    label: 'Destination',
    question: 'Where are you travelling to? (e.g., Mumbai or Moradabad)',
  },
  departureDate: {
    label: 'Departure date',
    question: 'What is your departure date? (e.g., 30/11/2026 or 30 November 2026)',
  },
  travelDate: {
    label: 'Travel date',
    question: 'What is your travel date? (e.g., 30/11/2026 or 30 November 2026)',
  },
  category: {
    label: 'Category',
    questionByType: {
      flight: 'Which flight category would you like? (e.g., OneWay, RoundTrip)',
      cab: 'Which cab category would you like? (e.g., Outstation, OneWay, Airport Transfer)',
      train: 'Which booking category is this? (e.g., OneWay, General, Tatkal)',
      hotel: 'Which room category do you prefer? (e.g., Standard, Deluxe, Suite)',
    },
  },
  trainNumber: {
    label: 'Train name/number',
    question: 'Which train would you like to book? (e.g., Jhansi Express or 12002)',
  },
  seatingClass: {
    label: 'Seating class',
    question: 'Which seating class do you prefer? (e.g., Sleeper, Third AC, Second AC, First AC)',
  },
  location: {
    label: 'City/location',
    question: 'In which city or location would you like to book the hotel? (e.g., Goa or New Delhi)',
  },
  checkinDate: {
    label: 'Check-in date',
    question: 'What is your check-in date? (e.g., 30/11/2026)',
  },
  checkoutDate: {
    label: 'Check-out date',
    question: 'What is your check-out date? (e.g., 02/12/2026)',
  },
  rooms: {
    label: 'Number of rooms',
    question: 'How many rooms do you need? (e.g., 1, 2)',
  },
};

const DATE_VALUE_REGEX =
  /^(\d{1,4}[/-]\d{1,2}[/-]\d{1,4}|\d{1,2}(?:st|nd|rd|th)?\s+[a-zA-Z]+(?:\s+\d{4})?|[a-zA-Z]+\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|today|tomorrow)$/i;

const DATE_ON_PATTERN =
  /\bon\s+(\d{1,4}[/-]\d{1,2}[/-]\d{1,4}|\d{1,2}(?:st|nd|rd|th)?\s+[a-zA-Z]+\s+\d{4}|[a-zA-Z]+\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})/i;

const DATE_FIELDS = new Set(['departureDate', 'travelDate', 'checkinDate', 'checkoutDate']);

/**
 * Extracts source and destination from phrases like "from <source> to <destination>".
 * Matching the paired clause avoids false matches on infinitives such as "want to book".
 */
function extractRoute(prompt) {
  const paired = prompt.match(
    /\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s*(?:,|\.|;|\bon\b|\bcategory\b|\bflight\b|\bairline\b|\btrain\b|\bclass\b|$))/i
  );
  if (paired) {
    return {
      fromCity: paired[1].trim(),
      destination: paired[2].trim(),
    };
  }

  const fromOnly = prompt.match(
    /\bfrom\s+(.+?)(?=\s*(?:,|\.|;|\bon\b|\bto\b|\bcategory\b|$))/i
  )?.[1]?.trim();

  const toOnly = prompt.match(
    /\bto\s+(?!book\b|reserve\b)(.+?)(?=\s*(?:,|\.|;|\bon\b|\bfrom\b|\bcategory\b|$))/i
  )?.[1]?.trim();

  return { fromCity: fromOnly, destination: toOnly };
}

export function hasAllRequiredFields(type, fields) {
  const required = requiredFieldsMap[type];
  return required.every(field => fields[field]);
}

export function getMissingFields(type, fields) {
  const required = requiredFieldsMap[type];
  return required.filter(field => !fields[field]);
}

export function getFieldLabel(field) {
  return FIELD_META[field]?.label || field;
}

export function getFieldQuestion(type, field) {
  const meta = FIELD_META[field];
  if (!meta) return `Please provide ${field}:`;
  if (meta.questionByType) {
    return meta.questionByType[type] || `Please specify ${meta.label.toLowerCase()}:`;
  }
  return meta.question;
}

/**
 * Parses a conversational single-field answer when the bot is awaiting a specific field.
 * Returns { value, error } so invalid dates/numbers prompt cleanly without corrupting state.
 */
export function parseSingleFieldAnswer(field, rawInput) {
  const cleaned = (rawInput || '').trim().replace(/[.,;]+$/, '').trim();
  if (!cleaned) {
    return { value: null, error: 'Please enter a valid value.' };
  }

  if (DATE_FIELDS.has(field)) {
    const stripped = cleaned.replace(/^(?:on|date|check\s*in|check\s*out)\s*:?\s*/i, '').trim();
    if (!DATE_VALUE_REGEX.test(stripped)) {
      return {
        value: null,
        error: 'That does not look like a valid date. Please use a format like 30/11/2026 or 30 November 2026.',
      };
    }
    return { value: stripped, error: null };
  }

  if (field === 'rooms') {
    const match = cleaned.match(/(\d+)/);
    const num = match ? parseInt(match[1], 10) : NaN;
    if (!Number.isFinite(num) || num < 1) {
      return { value: null, error: 'Please enter a valid number of rooms (e.g., 1 or 2).' };
    }
    return { value: num, error: null };
  }

  const prefixMap = {
    fromCity: /^from\s+/i,
    destination: /^to\s+/i,
    location: /^(?:in|at)\s+/i,
    category: /^category\s*:?\s*/i,
    trainNumber: /^train\s*:?\s*/i,
    seatingClass: /^class\s*:?\s*/i,
  };
  const stripped = prefixMap[field] ? cleaned.replace(prefixMap[field], '').trim() : cleaned;
  if (!stripped) {
    return { value: null, error: `Please provide a valid ${getFieldLabel(field).toLowerCase()}.` };
  }
  return { value: stripped, error: null };
}

export function extractFields(prompt, email) {
  const { fromCity, destination } = extractRoute(prompt);
  const parsedDate = prompt.match(DATE_ON_PATTERN)?.[1]?.trim();

  // Avoid treating filler words ("book a flight on ...") as an airline/flight name.
  const flightName = prompt
    .match(
      /\b(?:airline|flight)\s+(?!on\b|from\b|to\b|for\b|in\b|tickets?\b|category\b)([a-zA-Z0-9\s-]+?)(?=\s*(?:,|\.|;|\bon\b|\bfrom\b|\bto\b|\bcategory\b|$))/i
    )?.[1]
    ?.trim();

  const ticketMatch =
    prompt.match(/\btickets?\s*(\d+)/i)?.[1] || prompt.match(/(\d+)\s*tickets?\b/i)?.[1];
  const ticketCount = ticketMatch ? parseInt(ticketMatch, 10) : 1;

  const roomMatch =
    prompt.match(/\brooms?\s*(\d+)/i)?.[1] ||
    prompt.match(/(\d+)\s*rooms?\b/i)?.[1] ||
    prompt.match(/\bupto\s*(\d+)\s*rooms?/i)?.[1];
  const roomCount = roomMatch ? parseInt(roomMatch, 10) : undefined;

  return {
    // for all booking types
    email,
    category: prompt.match(/\bcategory\s+([a-zA-Z\s-]+?)(?=\s*(?:,|\.|;|$))/i)?.[1]?.trim(),
    fromCity,
    destination,
    departureDate: parsedDate,
    numberOfTickets: ticketCount,

    // flight fields
    flight: flightName,

    // train fields
    travelDate: parsedDate,
    trainNumber: prompt.match(/\btrain\s+(?!on\b|from\b|to\b|for\b|in\b|tickets?\b|category\b)([a-zA-Z0-9\s-]+?)(?=\s*(?:,|\.|;|\bon\b|\bfrom\b|\bto\b|\bclass\b|\bcategory\b|$))/i)?.[1]?.trim(),
    seatingClass: prompt.match(/\bclass\s+([a-zA-Z0-9\s-]+?)(?=\s*(?:,|\.|;|\btrain\b|\bcategory\b|$))/i)?.[1]?.trim(),

    // hotel fields
    location: prompt.match(/\bin\s+([a-zA-Z\s]+?)(?=\s*(?:,|\.|;|\bcheck|\brooms?\b|\bprice\b|\bcategory\b|$))/i)?.[1]?.trim(),
    checkinDate: prompt.match(/\bcheck\s*in\s*(?:date\s*)?:?\s*(.+?)(?=\s*(?:,|\.|;|\bcheck\s*out\b|\brooms?\b|\bprice\b|\bcategory\b|$))/i)?.[1]?.trim(),
    checkoutDate: prompt.match(/\bcheck\s*out\s*(?:date\s*)?:?\s*(.+?)(?=\s*(?:,|\.|;|\brooms?\b|\bprice\b|\bcategory\b|$))/i)?.[1]?.trim(),
    rooms: roomCount,
    price: parseFloat(prompt.match(/\bprice\s*(?:rs\.?|₹)?\s*([0-9]+)/i)?.[1] || '0'),
  };
}

export function detectBookingType(prompt) {
  if (!prompt || typeof prompt !== "string") {
    return null;
  }
  const p = prompt.toLowerCase();
  if (p.includes('flight')) return 'flight';
  if (p.includes('train')) return 'train';
  if (p.includes('cab')) return 'cab';
  if (p.includes('hotel')) return 'hotel';
  return null;
}
