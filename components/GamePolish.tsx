"use client";

import { Check } from "lucide-react";

// Presentation only: no subscriptions, database calls, or gameplay timers.
export function GamePolishStyles() {
  return <style>{`
    @keyframes uncoveredQuestionEnter {
      from { opacity: 0; transform: translateY(9px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes uncoveredVoteDot {
      0% { transform: scale(.72); }
      65% { transform: scale(1.15); }
      100% { transform: scale(1); }
    }
    @keyframes uncoveredGhostPeek {
      0% { opacity: 0; transform: translateX(110%) rotate(-18deg); }
      20% { opacity: 1; transform: translateX(8%) rotate(-13deg); }
      40% { opacity: 1; transform: translateX(8%) rotate(-4deg); }
      60% { opacity: 1; transform: translateX(8%) rotate(-13deg); }
      78% { opacity: 1; transform: translateX(8%) rotate(-8deg); }
      100% { opacity: 0; transform: translateX(110%) rotate(-18deg); }
    }
    .uncovered-question-enter { animation: uncoveredQuestionEnter 220ms cubic-bezier(.2,.75,.25,1) backwards; }
    .uncovered-vote-dot { animation: uncoveredVoteDot 240ms ease-out; }
    .uncovered-ghost-peek { animation: uncoveredGhostPeek 1800ms ease-in-out both; }
    @media (prefers-reduced-motion: reduce) {
      .uncovered-question-enter, .uncovered-vote-dot { animation: none !important; }
      .uncovered-ghost-peek { display: none !important; animation: none !important; }
    }
  `}</style>;
}

export function VoteProgress({ answered, total, label = "voted" }: {
  answered: number | null;
  total: number;
  label?: "voted" | "predicted";
}) {
  if (total <= 0 || answered === null) return null;
  const count = Math.max(0, Math.min(total, answered));
  return (
    <div className="mx-auto w-fit max-w-full space-y-1.5 text-center">
      {total <= 20 ? (
        <div aria-hidden="true" className="flex max-w-[17rem] flex-wrap justify-center gap-1.5">
          {Array.from({ length: total }, (_, index) => (
            <span key={index} className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 motion-reduce:transition-none ${index < count ? "uncovered-vote-dot border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700"}`}>
              {index < count && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
          ))}
        </div>
      ) : (
        <div aria-hidden="true" className="mx-auto h-2 w-40 max-w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${count / total * 100}%` }} />
        </div>
      )}
      <p className="text-xs font-bold text-slate-600 dark:text-slate-300">{count} / {total} {label}</p>
    </div>
  );
}

// Stable per round, so roster updates and progress renders never reroll the ghost.
function hashRound(key: string) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

export function WaitingGhost({ roundKey }: { roundKey: string }) {
  const hash = hashRound(roundKey);
  // About one in five waiting rounds, only if the wait lasts long enough.
  //if (!roundKey) return null;
  if (!roundKey || hash % 5 !== 0) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl">
      <div className="uncovered-ghost-peek absolute right-0 top-4 opacity-0" style={{ animationDelay: `${4500 + hash % 1700}ms` }}>
        {/* Same little ghost silhouette as the Paranoia final reveal. */}
        <svg viewBox="0 0 180 180" className="h-16 w-16 drop-shadow-md" fill="none">
          <path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5" strokeLinejoin="round" />
          <ellipse cx="65" cy="59" rx="7" ry="10" fill="#4c1d95" />
          <ellipse cx="105" cy="59" rx="7" ry="10" fill="#4c1d95" />
          <path d="M78 77q7 8 14 0" stroke="#4c1d95" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
