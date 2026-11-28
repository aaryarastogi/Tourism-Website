import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { MessageCircle, X, Send, RotateCcw } from "lucide-react";
import { jwtDecode } from "jwt-decode";
import chatbot from "../../Images/chatbot.png";
import backend_url from "../../config";
import { useTheme } from "../../context/ThemeContext";

const INITIAL_INPUT_CONFIG = {
  field: "bookingType",
  inputType: "chips",
  options: [
    { label: "✈️ Book Flight", value: "book a flight" },
    { label: "🚆 Book Train", value: "book a train" },
    { label: "🏨 Book Hotel", value: "book a hotel" },
    { label: "🚕 Book Cab", value: "book a cab" },
  ],
};

const INITIAL_MESSAGE = {
  sender: "bot",
  text: "Hello 👋 I'm your travel assistant! Pick an option below or type your booking details — I can also ask step-by-step.",
  inputConfig: INITIAL_INPUT_CONFIG,
};

function getUserEmail() {
  const token = localStorage.getItem("token");
  if (!token) return null;

  try {
    const decoded = jwtDecode(token);
    return decoded.user?.email || decoded.email || null;
  } catch (err) {
    console.error("Invalid token:", err);
    return null;
  }
}

function getDraftStorageKey(email) {
  return `chatbot_draft_${email || "guest"}`;
}

function loadSavedDraft(email) {
  try {
    const raw = localStorage.getItem(getDraftStorageKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function formatDateToDDMMYYYY(isoDate) {
  if (!isoDate || !isoDate.includes("-")) return isoDate;
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

export default function ChatBot() {
  const { isDark } = useTheme();
  const initialEmail = getUserEmail();
  const initialDraft = loadSavedDraft(initialEmail);

  const [open, setOpen] = useState(
    () => Boolean(initialDraft) && sessionStorage.getItem("chatbot_open") === "true"
  );
  const [messages, setMessages] = useState(() => initialDraft || [INITIAL_MESSAGE]);
  const [hasDraft, setHasDraft] = useState(() => Boolean(initialDraft));
  const [input, setInput] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef(null);

  const todayISO = new Date().toISOString().split("T")[0];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, open]);

  /**
   * Mirrors page-refresh behavior: keeps in-progress booking drafts synced with the server,
   * and clears completed or non-booking chats back to the initial greeting.
   */
  const syncOrRefreshChat = async ({ clearIfNoDraft = false } = {}) => {
    const email = getUserEmail();
    const draft = loadSavedDraft(email);

    if (!draft || !email) {
      if (clearIfNoDraft) {
        localStorage.removeItem(getDraftStorageKey(email));
        sessionStorage.removeItem("chatbot_open");
        setHasDraft(false);
        setMessages([INITIAL_MESSAGE]);
        setInput("");
        setSelectedDate("");
      }
      return;
    }

    try {
      const res = await axios.get(`${backend_url}/api/chat`, { params: { email } });
      if (res.data?.active) {
        setMessages((prev) => {
          const base = prev.length > 0 ? prev : draft;
          const updated = [...base];
          const last = updated[updated.length - 1];
          if (last && last.sender === "bot" && res.data.inputConfig) {
            updated[updated.length - 1] = { ...last, inputConfig: res.data.inputConfig };
          }
          return updated;
        });
        setHasDraft(true);
      } else {
        localStorage.removeItem(getDraftStorageKey(email));
        sessionStorage.removeItem("chatbot_open");
        setMessages([INITIAL_MESSAGE]);
        setHasDraft(false);
        setInput("");
        setSelectedDate("");
      }
    } catch (err) {
      console.error("Failed to verify chat draft:", err);
    }
  };

  // Verify any saved in-progress booking draft against the backend session on mount.
  useEffect(() => {
    syncOrRefreshChat();
  }, []);

  const handleSetOpen = (nextOpen) => {
    setOpen(nextOpen);
    if (nextOpen && hasDraft) {
      sessionStorage.setItem("chatbot_open", "true");
    } else if (!nextOpen) {
      sessionStorage.removeItem("chatbot_open");
    }
  };

  const sendMessage = async (overrideText) => {
    const trimmed = (typeof overrideText === "string" ? overrideText : input).trim();
    if (!trimmed || isSending) return;

    const newMessages = [...messages, { sender: "user", text: trimmed }];
    setMessages(newMessages);
    if (typeof overrideText !== "string") {
      setInput("");
    }
    setSelectedDate("");
    setIsSending(true);

    const email = getUserEmail();
    const storageKey = getDraftStorageKey(email);

    try {
      const res = await axios.post(`${backend_url}/api/chat`, {
        prompt: trimmed,
        email,
      });

      const botReply = res.data.reply || "Sorry, I didn’t understand that.";
      const updatedMessages = [
        ...newMessages,
        {
          sender: "bot",
          text: botReply,
          inputConfig: res.data.inputConfig || null,
        },
      ];
      setMessages(updatedMessages);

      // Persist draft only while booking is incomplete; clear storage once confirmed or cancelled.
      if (res.data.bookingInProgress) {
        localStorage.setItem(storageKey, JSON.stringify(updatedMessages));
        sessionStorage.setItem("chatbot_open", "true");
        setHasDraft(true);
      } else {
        localStorage.removeItem(storageKey);
        sessionStorage.removeItem("chatbot_open");
        setHasDraft(false);
      }
    } catch (err) {
      const errReply = err.response?.data?.reply || "Something went wrong. Please try again.";
      setMessages([...newMessages, { sender: "bot", text: errReply }]);
    } finally {
      setIsSending(false);
    }
  };

  const refreshChat = () => syncOrRefreshChat({ clearIfNoDraft: true });

  const renderInteractiveInput = (inputConfig) => {
    if (!inputConfig) return null;

    if (inputConfig.inputType === "chips" && Array.isArray(inputConfig.options)) {
      return (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {inputConfig.options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => sendMessage(opt.value)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all duration-200 ${
                isDark
                  ? "bg-gray-800 border-indigo-400/50 text-indigo-200 hover:bg-indigo-600 hover:text-white"
                  : "bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-600 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
          {inputConfig.field !== "bookingType" && (
            <button
              type="button"
              onClick={() => sendMessage("cancel")}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all duration-200 ${
                isDark
                  ? "bg-gray-800 border-red-400/40 text-red-300 hover:bg-red-600 hover:text-white"
                  : "bg-red-50 border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
              }`}
            >
              Cancel
            </button>
          )}
        </div>
      );
    }

    if (inputConfig.inputType === "select" && Array.isArray(inputConfig.options)) {
      return (
        <div className="mt-2.5 space-y-1.5">
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) sendMessage(e.target.value);
            }}
            className={`w-full px-2.5 py-1.5 rounded-lg text-xs border outline-none cursor-pointer ${
              isDark
                ? "bg-gray-800 border-gray-600 text-gray-100 focus:border-indigo-400"
                : "bg-gray-50 border-gray-300 text-gray-800 focus:border-indigo-500"
            }`}
          >
            <option value="">{inputConfig.placeholder || "Select an option..."}</option>
            {inputConfig.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <div className="flex items-center justify-between text-[11px] opacity-75">
            <span>Or type below</span>
            <button
              type="button"
              onClick={() => sendMessage("cancel")}
              className="text-red-500 hover:underline font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      );
    }

    if (inputConfig.inputType === "date") {
      return (
        <div className="mt-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              min={todayISO}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className={`flex-1 px-2 py-1 rounded-lg text-xs border outline-none ${
                isDark
                  ? "bg-gray-800 border-gray-600 text-gray-100"
                  : "bg-gray-50 border-gray-300 text-gray-800"
              }`}
            />
            <button
              type="button"
              disabled={!selectedDate}
              onClick={() => sendMessage(formatDateToDDMMYYYY(selectedDate))}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedDate
                  ? "bg-indigo-600 text-white hover:bg-indigo-700"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              }`}
            >
              Confirm
            </button>
          </div>
          <button
            type="button"
            onClick={() => sendMessage("cancel")}
            className="text-[11px] text-red-500 hover:underline font-medium"
          >
            Cancel
          </button>
        </div>
      );
    }

    return null;
  };

  return (
    <div>
      {!open && (
        <button
          onClick={() => handleSetOpen(true)}
          className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 bg-gradient-to-r from-blue-500 to-indigo-600 p-3 sm:p-4 rounded-full shadow-2xl text-white hover:scale-110 transition-all duration-300 z-[9999] hover:shadow-blue-500/50"
          title="Chat with us"
        >
          <MessageCircle size={28} />
          {hasDraft && (
            <span
              className="absolute top-0 right-0 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white"
              title="In-progress booking saved"
            />
          )}
        </button>
      )}
      {open && (
        <div className={`fixed bottom-24 sm:bottom-20 right-4 sm:right-6 w-[calc(100vw-2rem)] sm:w-80 md:w-96 h-[500px] sm:h-[460px] ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} z-[9999] shadow-2xl rounded-2xl flex flex-col border transition-colors duration-300 animate-[fadeIn_0.3s_ease-in-out]`}>
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-4 py-3 flex justify-between items-center rounded-t-2xl shadow-lg">
            <div className="flex items-center gap-2.5">
              <div className="relative">
                <img src={chatbot} alt="Bot" className="w-8 h-8 rounded-full border-2 border-white/30" />
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 rounded-full border-2 border-white"></div>
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-sm sm:text-base">Travel Assistant</span>
                <span className="text-xs text-white/80">Online</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={refreshChat}
                className="hover:bg-white/20 rounded-full p-1.5 transition-all duration-200"
                title="Refresh chat"
              >
                <RotateCcw size={17} />
              </button>
              <button
                onClick={() => handleSetOpen(false)}
                className="hover:bg-white/20 rounded-full p-1.5 transition-all duration-200 hover:rotate-90"
                title="Close chat"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className={`flex-1 overflow-y-auto p-4 space-y-3 ${isDark ? 'bg-gray-900' : 'bg-gray-50'} transition-colors duration-300`}>
            {messages.map((msg, idx) => {
              const isLatestBot = msg.sender === "bot" && idx === messages.length - 1 && !isSending;
              return (
                <div
                  key={idx}
                  className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"} animate-[fadeInUp_0.3s_ease-in-out]`}
                >
                  <div className={`flex items-start gap-2 max-w-[88%] sm:max-w-[82%] ${msg.sender === "user" ? "flex-row-reverse" : "flex-row"}`}>
                    {msg.sender === "bot" && (
                      <div className="w-6 h-6 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0 mt-1">
                        <img src={chatbot} alt="Bot" className="w-4 h-4 rounded-full" />
                      </div>
                    )}
                    <div
                      className={`px-3.5 py-2.5 rounded-2xl text-sm shadow-md ${
                        msg.sender === "user"
                          ? `bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-br-none ${isDark ? 'shadow-blue-500/30' : ''}`
                          : `${isDark ? 'bg-gray-700 text-gray-100' : 'bg-white text-gray-800'} rounded-bl-none ${isDark ? 'shadow-gray-800/50' : 'shadow-gray-200'}`
                      }`}
                    >
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                      {isLatestBot && renderInteractiveInput(msg.inputConfig)}
                    </div>
                  </div>
                </div>
              );
            })}
            {isSending && (
              <div className="flex justify-start">
                <div className={`px-4 py-2.5 rounded-2xl text-sm shadow-md rounded-bl-none ${isDark ? 'bg-gray-700 text-gray-100' : 'bg-white text-gray-500'}`}>
                  Typing...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className={`flex items-center gap-2 border-t ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-white'} p-3 rounded-b-2xl transition-colors duration-300`}>
            <input
              className={`flex-1 px-4 py-2.5 text-sm rounded-xl outline-none transition-colors duration-300 ${
                isDark 
                  ? 'bg-gray-700 text-white placeholder-gray-300 border border-gray-600 focus:border-indigo-400' 
                  : 'bg-gray-100 text-gray-800 placeholder-gray-500 border border-gray-200 focus:border-indigo-500'
              }`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your message..."
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || isSending}
              className={`p-2.5 rounded-xl transition-all duration-300 ${
                input.trim() && !isSending
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 shadow-lg hover:shadow-xl transform hover:scale-105'
                  : `${isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-200 text-gray-400'} cursor-not-allowed`
              }`}
              title="Send message"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
