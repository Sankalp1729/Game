export function SpiralBinding() {
  const rings = Array.from({ length: 18 }, (_, i) => i);

  return (
    <div
      aria-hidden="true"
      className="hidden sm:flex pointer-events-none select-none fixed left-0 top-0 bottom-0 z-20 w-8 flex-col justify-evenly py-4"
    >
      {rings.map((idx) => (
        <svg
          key={idx}
          viewBox="0 0 36 32"
          className="w-full h-6 overflow-visible"
        >
          {/* Punched notebook hole */}
          <circle cx="24" cy="16" r="5.5" fill="var(--spiral-hole)" opacity="0.8" />
          <circle cx="24" cy="16" r="4" fill="var(--paper-bg)" />
          {/* Metallic wire spiral loop */}
          <path
            d="M 2 10 C 12 4, 27 8, 25 16 C 23 23, 10 25, 2 20"
            fill="none"
            stroke="var(--spiral-ring)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M 3 11 C 12 6, 25 9, 24 15"
            fill="none"
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </div>
  );
}

