"use client";
import { Check, Flame, HelpCircle } from "lucide-react";
import { GamePolishStyles } from "@/components/GamePolish";

export default function SecretWaiting({ game, message, confirmation, count, total = 0 }: {
  game: "paranoia" | "truth_or_dare";
  message: string;
  confirmation?: string;
  count?: number | null;
  total?: number;
}) {
  return <div className="relative mt-5 flex flex-col items-center gap-3 rounded-3xl bg-white/80 px-3 py-5 shadow-md dark:bg-slate-800">
    <GamePolishStyles />
    <style>{`
      @keyframes secretFloat {0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-8px) rotate(4deg)}}
      @keyframes secretWave {0%,20%,100%{transform:translateY(0)}10%{transform:translateY(-4px)}}
      .secret-float{animation:secretFloat 2s ease-in-out infinite}
      .secret-wave{animation:secretWave 2s ease-in-out infinite}
      @media(prefers-reduced-motion:reduce){.secret-float,.secret-wave{animation:none}}
    `}</style>
    <div aria-hidden="true" className="secret-float relative flex h-28 w-28 items-center justify-center rounded-full bg-violet-100 dark:bg-violet-950">
      {game === "paranoia" ? <svg viewBox="0 0 180 180" className="h-24 w-24 drop-shadow-md">
        <path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="65" cy="59" rx="7" ry="10" fill="#4c1d95"/><ellipse cx="105" cy="59" rx="7" ry="10" fill="#4c1d95"/><path d="M78 77q7 8 14 0" fill="none" stroke="#4c1d95" strokeWidth="4" strokeLinecap="round"/>
      </svg> : <div className="relative h-24 w-24">
        <div className="absolute left-2 top-2 flex h-20 w-14 -rotate-12 items-center justify-center rounded-xl border-2 border-blue-300 bg-blue-500 text-white shadow-lg"><HelpCircle className="h-8 w-8"/></div>
        <div className="absolute right-1 top-3 flex h-20 w-14 rotate-12 items-center justify-center rounded-xl border-2 border-pink-300 bg-rose-500 text-white shadow-lg"><Flame className="h-8 w-8"/></div>
      </div>}
      {confirmation && <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white dark:border-slate-800"><Check className="h-5 w-5"/></span>}
    </div>
    {confirmation && <p className="font-black text-emerald-700 dark:text-emerald-300">{confirmation}</p>}
    <p role="status" className="text-lg font-black text-violet-700 dark:text-violet-300"><span className="sr-only">{message}</span><span aria-hidden="true">{message.split(" ").map((word, wi) => <span key={wi} className="inline-block whitespace-nowrap">{word.split("").map((letter, i) => <span key={i} className="secret-wave inline-block" style={{animationDelay:`${(wi * 5 + i) * 45}ms`}}>{letter}</span>)}&nbsp;</span>)}</span></p>
    {count != null && total > 0 && <div className="space-y-1.5"><div aria-hidden="true" className="mx-auto flex max-w-[17rem] flex-wrap justify-center gap-1.5">{Array.from({length: Math.min(total, 20)}, (_, i) => <span key={i} className={`flex h-4 w-4 items-center justify-center rounded-full ${i < Math.ceil(Math.min(count,total) / total * Math.min(total,20)) ? "uncovered-vote-dot bg-emerald-500 text-white" : "bg-slate-200 dark:bg-slate-700"}`}>{i < Math.ceil(Math.min(count,total) / total * Math.min(total,20)) && <Check className="h-3 w-3"/>}</span>)}</div><p className="text-xs font-bold text-slate-600 dark:text-slate-300">{Math.min(count,total)} / {total} submitted</p></div>}
  </div>;
}
