type UncoveredLogoProps = {
  className?: string;
};

export default function UncoveredLogo({ className = "" }: UncoveredLogoProps) {
  return (
    <h1
      aria-label="Uncovered"
      className={`flex items-baseline justify-center whitespace-nowrap
        text-[clamp(2.5rem,16vw,7rem)]
        font-black tracking-[-0.03em] leading-none text-white
        ${className}`}
    >
      <style>{`
        @keyframes uncoveredLogoWave {
          0%, 48%, 100% { transform: translateY(0); }
          12% { transform: translateY(-0.055em); }
          24% { transform: translateY(0.018em); }
          36% { transform: translateY(0); }
        }
        @keyframes uncoveredLogoPeek {
          0%, 15% { transform: translate(0.38em, 0.12em) rotate(0deg) scale(.65); opacity: 0; }
          100% { transform: translate(0, 0) rotate(-24deg) scale(1); opacity: 1; }
        }
        @keyframes uncoveredLogoHandWave {
          0%, 100% { transform: rotate(0deg); }
          20%, 60% { transform: rotate(-25deg); }
          40%, 80% { transform: rotate(25deg); }
        }
        @keyframes uncoveredLogoBlink {
          0%, 42%, 46%, 100% { transform: scaleY(1); }
          44% { transform: scaleY(.12); }
        }
        .uncovered-logo-letter {
          display: inline-block;
          animation: uncoveredLogoWave 4.8s ease-in-out infinite;
        }
        .uncovered-logo-ghost {
          transform: rotate(-24deg);
          transform-origin: 72% 78%;
          animation: uncoveredLogoPeek .8s ease-out both;
        }
        .uncovered-logo-hand {
          transform-origin: 35px 89px;
          animation: uncoveredLogoHandWave 1s .8s ease-in-out both;
        }
        .uncovered-logo-eyes {
          transform-box: fill-box;
          transform-origin: center;
          animation: uncoveredLogoBlink 8s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .uncovered-logo-letter, .uncovered-logo-ghost, .uncovered-logo-eyes, .uncovered-logo-hand {
            animation: none !important;
          }
        }
      `}</style>
      <span aria-hidden="true" className="relative isolate inline-flex items-baseline">
        {/* The peek window is decorative and never changes the logo's layout. */}
        <span className="pointer-events-none absolute uncovered-logo-letter bottom-[-0.02em] left-[-0.43em] z-0 block h-[0.86em] w-[0.88em]">
          <svg viewBox="0 0 180 145" className="uncovered-logo-ghost block h-full w-full" aria-hidden="true">
            <path d="M30 124V72a60 60 0 0 1 120 0v52q-10 15-25 0-17 15-35 0-18 15-35 0-15 15-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5" strokeLinejoin="round" />
            <g className="uncovered-logo-eyes" fill="#4c1d95">
              <ellipse cx="70" cy="59" rx="7" ry="10" />
              <ellipse cx="110" cy="59" rx="7" ry="10" />
            </g>
            <path d="M82 80q8 8 16 0" fill="none" stroke="#4c1d95" strokeWidth="4" strokeLinecap="round" />
            <g className="uncovered-logo-hand"><ellipse cx="22" cy="76" rx="10" ry="17" transform="rotate(-25 22 76)" fill="white" stroke="#a78bfa" strokeWidth="3" /></g>
            <ellipse cx="150" cy="112" rx="12" ry="8" fill="white" stroke="#a78bfa" strokeWidth="3" />
          </svg>
        </span>
        {Array.from("Uncovered").map((letter, i) => (
          <span
            key={i}
            className={`relative z-10 drop-shadow-[0_0.1em_0_#316BF3] ${i === 0 ? "top-[0.19em]" : ""}`}
          >
            <span className="uncovered-logo-letter" style={{ animationDelay: `${i * 90}ms` }}>
              {letter}
            </span>
          </span>
        ))}
      </span>
    </h1>
  );
}
