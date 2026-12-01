import React, { useEffect, useState } from 'react';

/**
 * Full-screen branded splash screen displayed on window refresh / initial load.
 * Holds meter at ~85% until `isReady` becomes true, then completes to 100% and fades out.
 */
export const SplashScreen = ({ isReady = false, onComplete }) => {
  const [meterPercent, setMeterPercent] = useState(12);
  const [fadingOut, setFadingOut] = useState(false);

  // Advance smoothly up to 85% while page content is loading
  useEffect(() => {
    if (isReady) return;
    const t1 = setTimeout(() => setMeterPercent((p) => Math.max(p, 48)), 120);
    const t2 = setTimeout(() => setMeterPercent((p) => Math.max(p, 74)), 350);
    const t3 = setTimeout(() => setMeterPercent((p) => Math.max(p, 85)), 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [isReady]);

  // Complete to 100% when content is ready, then fade out and unmount
  useEffect(() => {
    if (!isReady) return;
    setMeterPercent(100);
    const fadeTimer = setTimeout(() => setFadingOut(true), 250);
    const doneTimer = setTimeout(() => onComplete?.(), 550);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [isReady, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white text-slate-900 transition-opacity duration-300 ease-out select-none ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle radial ambient tint */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(164, 167, 126, 0.08) 0%, rgba(255, 255, 255, 0) 60%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-6 px-6">
        {/* Centered NOTECH HVAC SYSTEMS lockup */}
        <div className="relative">
          <svg
            viewBox="0 0 320 78"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-16 sm:h-20 w-auto"
            aria-label="No-Tech HVAC Systems"
          >
          {/* N */}
          <path d="M10 8H24L45 33.5V8H57V46H43L22 20.5V46H10V8Z" fill="#1C2329" />
          <polygon points="23.5,27 23.5,46 33,46 33,38.5" fill="#D14924" />
          {/* O */}
          <path
            d="M72 8H103C107.4 8 111 11.6 111 16V38C111 42.4 107.4 46 103 46H72C67.6 46 64 42.4 64 38V16C64 11.6 67.6 8 72 8ZM76 18V36H99V18H76Z"
            fill="#1C2329"
          />
          {/* T */}
          <path d="M117 8H161V18H145V46H133V18H117V8Z" fill="#1C2329" />
          {/* E */}
          <path d="M167 8H206V18H179V22.5H199V31.5H179V36H206V46H167V8Z" fill="#1C2329" />
          {/* C */}
          <path
            d="M220 8H253V18H224V36H253V46H220C215.6 46 212 42.4 212 38V16C212 11.6 215.6 8 220 8Z"
            fill="#1C2329"
          />
          {/* H */}
          <path d="M260 8H272V22H292V8H304V46H292V32H272V46H260V8Z" fill="#1C2329" />
          {/* TM */}
          <text
            x="307"
            y="14"
            fill="#64748B"
            fontSize="7.5"
            fontWeight="600"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            TM
          </text>
          {/* Flanking lines + HVAC SYSTEMS */}
          <line x1="10" y1="57" x2="72" y2="57" stroke="#94A3B8" strokeWidth="1.5" />
          <text
            x="157"
            y="60.5"
            textAnchor="middle"
            fill="#1C2329"
            fontSize="10.5"
            fontWeight="700"
            letterSpacing="4.5"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            HVAC SYSTEMS
          </text>
          <line x1="242" y1="57" x2="304" y2="57" stroke="#94A3B8" strokeWidth="1.5" />
          {/* ENGINEERED FOR SIMPLICITY. */}
          <text
            x="157"
            y="73.5"
            textAnchor="middle"
            fill="#64748B"
            fontSize="7.5"
            fontWeight="500"
            letterSpacing="3.4"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            ENGINEERED FOR SIMPLICITY.
          </text>
          </svg>
        </div>

        {/* Meter line loader */}
        <div className="w-56">
          <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#73784F] via-[#A4A77E] to-[#D14924] transition-[width] duration-300 ease-out"
              style={{ width: `${meterPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
