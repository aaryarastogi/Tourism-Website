import React from "react";
import { useTheme } from "../context/ThemeContext";

const STAT_PLACEHOLDERS = [0, 1, 2, 3];
const DESTINATION_PLACEHOLDERS = [0, 1, 2, 3, 4];

/**
 * Full-screen website-layout shimmer skeleton shown while authentication completes.
 */
const LoadingFallback = ({
  message = "Signing you in...",
  subMessage = "Loading your journey...",
}) => {
  const { isDark } = useTheme();

  const surfaceBg = isDark
    ? "bg-gray-900 border-gray-800"
    : "bg-white border-indigo-100";

  const pageBg = isDark
    ? "bg-gradient-to-br from-gray-900 via-gray-800 to-indigo-950 text-gray-200"
    : "bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 text-gray-700";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`fixed inset-0 z-50 overflow-y-auto ${pageBg}`}
    >
      {/* Navbar skeleton */}
      <header
        className={`w-full h-16 px-4 sm:px-6 md:px-10 flex items-center justify-between border-b ${
          isDark ? "bg-gray-900/90 border-gray-800" : "bg-white/90 border-indigo-100"
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg shimmer-box" />
          <div className="w-36 sm:w-44 h-7 rounded-lg shimmer-box" />
        </div>

        <div className="flex items-center gap-3 sm:gap-5">
          <div className="hidden md:block w-24 h-5 rounded-md shimmer-box" />
          <div className="hidden md:block w-20 h-5 rounded-md shimmer-box" />
          <div className="hidden md:block w-20 h-5 rounded-md shimmer-box" />
          <div className="w-9 h-9 rounded-lg shimmer-box" />
          <div className="w-24 sm:w-32 h-9 rounded-lg shimmer-box" />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 md:px-8 py-4 sm:py-6">
        {/* Hero banner skeleton */}
        <section
          className={`relative min-h-[460px] sm:min-h-[520px] rounded-2xl border shadow-xl p-5 sm:p-10 flex flex-col justify-between overflow-hidden ${surfaceBg}`}
        >
          {/* Subtle status indicator */}
          <div className="flex justify-center">
            <div
              className={`inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium border shadow-sm ${
                isDark
                  ? "bg-gray-800/90 border-indigo-500/30 text-indigo-300"
                  : "bg-indigo-50/90 border-indigo-200 text-indigo-700"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-ping" />
              <span>{message}</span>
              <span className="hidden sm:inline opacity-75">• {subMessage}</span>
            </div>
          </div>

          {/* Hero headline, subtitle, and CTA button boxes */}
          <div className="flex flex-col items-center text-center my-8 space-y-4">
            <div className="w-64 sm:w-96 h-9 sm:h-12 rounded-xl shimmer-box" />
            <div className="w-44 sm:w-64 h-8 sm:h-10 rounded-xl shimmer-box" />
            <div className="w-full max-w-xl h-4 rounded-md shimmer-box mt-2" />
            <div className="w-4/5 max-w-md h-4 rounded-md shimmer-box" />

            <div className="flex flex-col sm:flex-row gap-3 pt-4 w-full sm:w-auto justify-center">
              <div className="w-full sm:w-48 h-12 rounded-xl shimmer-box" />
              <div className="w-full sm:w-48 h-12 rounded-xl shimmer-box" />
            </div>
          </div>

          {/* 4-column stats cards skeleton */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {STAT_PLACEHOLDERS.map((item) => (
              <div
                key={item}
                className={`rounded-xl border p-4 flex flex-col items-center space-y-2.5 ${
                  isDark
                    ? "bg-gray-800/60 border-gray-700"
                    : "bg-slate-50/80 border-gray-200/80"
                }`}
              >
                <div className="w-10 h-10 rounded-lg shimmer-box" />
                <div className="w-16 h-6 rounded-md shimmer-box" />
                <div className="w-24 h-4 rounded-md shimmer-box" />
              </div>
            ))}
          </div>
        </section>

        {/* Explore destinations section skeleton */}
        <section className="mt-10 sm:mt-14 pb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div className="w-64 sm:w-80 h-9 rounded-xl shimmer-box" />
            <div className="w-full md:w-72 h-10 rounded-lg shimmer-box" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {DESTINATION_PLACEHOLDERS.map((card) => (
              <div
                key={card}
                className={`rounded-2xl border overflow-hidden shadow-md p-3 space-y-3 ${surfaceBg}`}
              >
                <div className="w-full h-44 rounded-xl shimmer-box" />
                <div className="w-3/4 h-5 rounded-md shimmer-box" />
                <div className="w-1/2 h-4 rounded-md shimmer-box" />
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};

export default LoadingFallback;
