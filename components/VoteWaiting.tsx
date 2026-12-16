"use client";

import { Flame, PartyPopper, Check } from "lucide-react";
import { VoteProgress, WaitingGhost } from "@/components/GamePolish";

export default function VoteWaiting({ game, roundKey, answered, total }: {
  game: "spicy" | "party";
  roundKey: string;
  answered: number | null;
  total: number;
}) {
  const spicy = game === "spicy";
  const Icon = spicy ? Flame : PartyPopper;
  const message = "Waiting for everyone...";
  return (
    <div role="status" className="relative isolate mt-3 flex min-h-[15rem] flex-1 flex-col items-center justify-center gap-3 rounded-3xl bg-white/60 p-3 dark:bg-slate-800/60">
      <style>{`
        @keyframes voteFloat { 0%,100% { transform:translateY(0) rotate(-4deg) } 50% { transform:translateY(-9px) rotate(4deg) } }
        @keyframes voteWave { 0%,20%,100% { transform:translateY(0) } 10% { transform:translateY(-4px) } }
        @keyframes voteEnter { from { opacity:0; transform:scale(.96) } to { opacity:1; transform:scale(1) } }
        .vote-float { animation:voteFloat 2s ease-in-out infinite }
        .vote-wave { animation:voteWave 2s ease-in-out infinite }
        .vote-enter { animation:voteEnter 180ms ease-out both }
        @media(prefers-reduced-motion:reduce) { .vote-float,.vote-wave,.vote-enter { animation:none!important } }
      `}</style>
      <WaitingGhost roundKey={roundKey} />
      <div aria-hidden="true" className="vote-enter relative z-10">
        <div className={`vote-float relative flex h-28 w-28 items-center justify-center rounded-full sm:h-40 sm:w-40 ${spicy ? "bg-rose-100 text-rose-500 dark:bg-rose-950 dark:text-rose-300" : "bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-300"}`}>
          <Icon className="h-16 w-16 sm:h-24 sm:w-24" strokeWidth={1.8} />
          <span className="absolute -bottom-1 -right-1 flex h-10 w-10 items-center justify-center rounded-full border-4 border-white bg-emerald-500 text-white dark:border-slate-800"><Check className="h-5 w-5" /></span>
        </div>
      </div>
      <div className="relative z-10 text-center">
        <p className="mb-2 text-sm font-black text-emerald-700 dark:text-emerald-300">Answer locked in!</p>
        <p className={`text-lg font-black ${spicy ? "text-rose-700 dark:text-rose-300" : "text-violet-700 dark:text-violet-300"}`}>
          <span className="sr-only">{message}</span>
          <span aria-hidden="true">{message.split(" ").map((word, wi) => <span key={wi} className="inline-block whitespace-nowrap">{word.split("").map((letter, li) => <span key={li} className="vote-wave inline-block" style={{ animationDelay: `${(message.split(" ").slice(0, wi).join(" ").length + (wi ? 1 : 0) + li) * 45}ms` }}>{letter}</span>)}{wi < message.split(" ").length - 1 ? "\u00a0" : ""}</span>)}</span>
        </p>
      </div>
      <div className={`relative z-10 flex items-center justify-center ${total > 10 && total <= 20 ? "min-h-16" : "min-h-10"}`}>
        <VoteProgress answered={answered} total={total} />
      </div>
    </div>
  );
}
