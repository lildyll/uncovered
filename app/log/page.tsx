"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import UncoveredLogo from "@/components/UncoveredLogo";
import { ArrowLeft, BarChart3, Eye, Gamepad2, Layers3, Users, Sparkles, Flame, PartyPopper, Ghost, Target, Spade, Crown, Trophy, Shield, Diamond, Forward, HeartHandshake } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Game = "spicy" | "party" | "paranoia" | "truth_or_dare" | "on_the_spot" | "busted" | "wheel_of_secrets" | "red_or_black" | "undercover" | "pass_that" | "trust_fall";
type GameHistory = {
  id: string;
  game: Game;
  played_on: string;
  player_count: number;
  rounds_completed: number;
  votes_cast: number;
  uncovered_rounds: number;
  unanimous_rounds: number;
  status: "completed" | "ended_early" | "interrupted";
};
const modes: { key: Game; label: string; color: string; pack: "classic" | "casino" | "arcade"; icon: typeof Gamepad2 }[] = [
  {key:"trust_fall",pack:"arcade",icon:HeartHandshake,label:"Trust Fall",color:"bg-sky-600"},
  {key:"pass_that",pack:"arcade",icon:Forward,label:"Pass That!",color:"bg-orange-500"},
  {key:"undercover",pack:"arcade",icon:Ghost,label:"Undercover",color:"bg-indigo-600"},
  { key: "red_or_black", pack: "casino", icon: Diamond, label: "Red or Black", color: "bg-rose-600" },
  { key: "wheel_of_secrets", pack: "casino", icon: Target, label: "Wheel of Secrets", color: "bg-amber-500" },
  { key: "busted", pack: "casino", icon: Spade, label: "Busted", color: "bg-emerald-600" },
  { key: "on_the_spot", pack: "classic", icon: Target, label: "On the Spot", color: "bg-amber-500" },
  { key: "party", pack: "classic", icon: PartyPopper, label: "Party Mode", color: "bg-violet-500" },
  { key: "spicy", pack: "classic", icon: Flame, label: "Spicy", color: "bg-rose-500" },
  { key: "paranoia", pack: "classic", icon: Ghost, label: "Paranoia", color: "bg-blue-500" },
  { key: "truth_or_dare", pack: "classic", icon: Sparkles, label: "Truth or Dare", color: "bg-emerald-500" },
];
const fmt = (n: number) => n.toLocaleString("en-US");

function StatsGhost({ className = "" }: { className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 180 180" className={className}>
    <path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5" strokeLinejoin="round"/>
    <ellipse cx="65" cy="59" rx="7" ry="10" fill="#4c1d95"/>
    <ellipse cx="105" cy="59" rx="7" ry="10" fill="#4c1d95"/>
    <path d="M78 77q7 8 14 0" fill="none" stroke="#4c1d95" strokeWidth="4" strokeLinecap="round"/>
  </svg>;
}

function PackPodium({ pack, games }: { pack: "classic" | "casino" | "arcade"; games: GameHistory[] }) {
  const casino = pack === "casino";
  const arcade = pack === "arcade";
  const counts = new Map<Game, number>();
  for (const game of games) counts.set(game.game, (counts.get(game.game) || 0) + 1);
  const ranked = modes.filter(m => m.pack === pack).map(m => ({ ...m, count: counts.get(m.key) || 0 }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const total = ranked.reduce((n, m) => n + m.count, 0);
  const top = ranked.filter(m => m.count > 0).slice(0, 3);
  const PackIcon = casino ? Spade : arcade ? Gamepad2 : PartyPopper;
  return <section className={`overflow-hidden rounded-[28px] border p-3 shadow-xl sm:p-5 ${casino ? "border-amber-400/60 bg-gradient-to-br from-emerald-800 to-emerald-950 text-white" : arcade ? "border-fuchsia-400 bg-gradient-to-br from-purple-700 to-fuchsia-950 text-white" : "border-sky-300 bg-gradient-to-br from-blue-600 to-blue-950 text-white"}`}>
    <div className="flex items-center gap-2"><PackIcon className={casino ? "text-amber-300" : arcade ? "text-pink-200" : "text-sky-200"}/><h2 className="text-lg font-black sm:text-xl">Top {casino ? "Casino" : arcade ? "Arcade" : "Classic"} Games</h2></div>
    <p className="mt-1 text-xs font-semibold text-white/80">{fmt(total)} {total === 1 ? "game" : "games"} played in this pack</p>
    {top.length === 0 ? <p className="py-12 text-center text-sm font-bold text-white/80">No games played yet.</p> : <div className="mt-5 grid grid-cols-3 items-end gap-1.5 sm:gap-2">
      {[1,0,2].map(rank => {
        const mode = top[rank];
        if (!mode) return <div key={rank} className="min-w-0"/>;
        const Icon = mode.icon;
        const medal = ["bg-gradient-to-b from-yellow-200 to-amber-500 text-amber-950", "bg-gradient-to-b from-slate-100 to-slate-400 text-slate-900", "bg-gradient-to-b from-orange-200 to-orange-500 text-orange-950"][rank];
        return <div key={mode.key} className="flex min-w-0 flex-col items-center text-center motion-safe:animate-[logRise_.45s_ease-out_both]" style={{animationDelay: `${(2-rank)*100}ms`}}>
          {rank === 0 && <Crown className="mb-1 h-6 w-6 text-yellow-300"/>}
          <div className={`mb-2 grid h-10 w-10 place-items-center rounded-2xl border border-white/30 shadow-lg sm:h-12 sm:w-12 ${mode.color}`}><Icon className="h-6 w-6"/></div>
          <p className="flex min-h-10 items-center justify-center break-words text-xs font-black leading-tight sm:text-sm">{mode.label}</p>
          <p className="text-xl font-black tabular-nums">{fmt(mode.count)}</p>
          <p className="mb-2 text-[10px] font-semibold text-white/80">{Math.round(mode.count / total * 100)}% of pack</p>
          <div className={`flex w-full items-center justify-center rounded-t-xl text-3xl font-black shadow-inner ${medal} ${["h-24", "h-16", "h-12"][rank]}`}>#{rank+1}</div>
        </div>;
      })}
    </div>}
    <p className="mt-3 text-center text-[11px] font-semibold text-white/75">Ranked by games played</p>
  </section>;
}

export default function GameLogPage() {
  const [games, setGames] = useState<GameHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      const { data, error: fetchError } = await supabase
        .from("public_game_history")
        .select("id,game,played_on,player_count,rounds_completed,votes_cast,uncovered_rounds,unanimous_rounds,status")
        .order("played_on", { ascending: false })
        .limit(10000);
      if (!active) return;
      if (fetchError) setError(fetchError.message);
      else setGames((data || []) as GameHistory[]);
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);
  const totals = useMemo(() => ({
    games: games.length,
    rounds: games.reduce((n, g) => n + g.rounds_completed, 0),
    uncovered: games.reduce((n, g) => n + g.uncovered_rounds, 0),
    biggest: games.reduce((n, g) => Math.max(n, g.player_count), 0),
    unanimous: games.reduce((n, g) => n + g.unanimous_rounds, 0),
    votes: games.reduce((n, g) => n + g.votes_cast, 0),
  }), [games]);
  const stats = [
    { label: "Games Played", value: totals.games, icon: Gamepad2 },
    { label: "Rounds Played", value: totals.rounds, icon: Layers3 },
    { label: "Rounds Uncovered", value: totals.uncovered, icon: Eye },
    { label: "Biggest Party", value: totals.biggest, icon: Users },
    { label: "Unanimous Votes", value: totals.unanimous, icon: Sparkles },
    { label: "Votes Cast", value: totals.votes, icon: BarChart3 },
  ];
  return (
    <main className="relative isolate min-h-screen overflow-x-clip bg-gradient-to-br from-sky-300 via-sky-200 to-cyan-100 px-3 py-8 sm:px-5 text-slate-800 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 dark:text-slate-100">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="log-ghost-drift absolute left-0 top-0 h-16 w-16 opacity-40 sm:h-24 sm:w-24"><StatsGhost className="log-ghost-bob h-full w-full"/></div>
      </div>
      <div className="relative z-10 mx-auto max-w-4xl">
        <Link href="/" className="inline-flex items-center gap-2 rounded-2xl bg-white/75 px-4 py-3 font-bold text-blue-600 shadow-md dark:bg-slate-800 dark:text-sky-300"><ArrowLeft size={18}/> Back Home</Link>
        <style>{`@keyframes logRise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes logGhostDrift {
            0%,100% { transform: translate(4vw,18vh); }
            25% { transform: translate(calc(100vw - 7rem),30vh); }
            50% { transform: translate(calc(100vw - 7rem),72vh); }
            75% { transform: translate(4vw,58vh); }
          }
          @keyframes logGhostBob { 0%,100% { transform: translateY(-6px) rotate(-5deg); } 50% { transform: translateY(6px) rotate(5deg); } }
          .log-ghost-drift { animation: logGhostDrift 26s ease-in-out infinite; }
          .log-ghost-bob { animation: logGhostBob 2.8s ease-in-out infinite; }
          @media (prefers-reduced-motion: reduce) { .log-ghost-drift,.log-ghost-bob { animation: none; } .log-ghost-drift { display:none; } }
        `}</style>
        <header className="relative mb-6 mt-7 overflow-hidden rounded-[32px] bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 px-4 py-8 text-center shadow-xl">
          <BarChart3 className="mx-auto mb-3 h-9 w-9 text-sky-200"/>
          <UncoveredLogo className="relative !text-[clamp(1.5rem,10vw,4.5rem)]" />
          <p className="mt-5 text-xl font-black uppercase tracking-[0.22em] text-white sm:text-2xl">Stats</p>
          <p className="mt-4 font-bold text-sky-100">The numbers don&apos;t lie.</p>
        </header>
        {error && <p role="alert" className="mb-5 rounded-xl bg-red-100 p-4 font-bold text-red-700">Could not load statistics: {error}</p>}
        {loading ? <p className="text-center font-bold">Loading statistics...</p> : error ? null : (
          <>
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Game statistics">
              {stats.map(({label,value,icon:Icon}) => <div key={label} className="rounded-3xl border border-white/50 bg-white/75 p-3 text-center shadow-lg sm:p-5 backdrop-blur-md dark:border-slate-700 dark:bg-slate-800/90">
                <div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-sky-300"><Icon size={24}/></div>
                <p className="break-words text-2xl font-black tabular-nums text-slate-800 sm:text-3xl dark:text-white">{fmt(value)}</p>
                <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-300">{label}</p>
              </div>)}
            </section>
            <div className="mb-3 mt-8 flex items-center gap-2"><Trophy className="text-amber-500"/><h2 className="text-2xl font-black">The Leaderboards</h2></div>
            <div className="grid gap-4 sm:grid-cols-2"><PackPodium pack="classic" games={games}/><PackPodium pack="casino" games={games}/><PackPodium pack="arcade" games={games}/></div>
            <section className="mt-6 rounded-[32px] border border-white/50 bg-white/75 p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800/90">
              <h2 className="text-2xl font-black">Recent Games</h2>
              <p className="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">Only anonymous summaries are shown.</p>
              <div className="mt-5 space-y-3">{games.slice(0,5).map(g => { const mode = modes.find(m => m.key === g.game); const Icon = mode?.icon || Gamepad2; return <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-700">
                <div className="flex min-w-0 items-center gap-3"><div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white ${mode?.color || "bg-slate-500"}`}><Icon size={21}/></div><div className="min-w-0"><p className="font-black">{mode?.label || g.game}</p><p className="text-xs font-semibold text-slate-500 dark:text-slate-300">{new Date(`${g.played_on}T12:00:00`).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})} · {g.player_count} players · {g.rounds_completed} rounds</p></div></div>
                <span className={`rounded-full px-3 py-1 text-xs font-black ${g.status === "completed" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : g.status === "ended_early" ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"}`} >{g.status === "completed" ? "Completed" : g.status === "ended_early" ? "Ended Early" : "Interrupted"}</span>
              </div>;})}
              {!games.length && <p className="py-6 text-center font-bold text-slate-500 dark:text-slate-300">No games recorded yet. Be the first!</p>}</div>
            </section>
            <p className="mt-6 text-center text-xs font-semibold text-sky-800 dark:text-slate-400"><Shield className="mr-1 inline h-4 w-4"/>No player names, photos, questions, or individual answers are saved in this history.</p>
          </>
        )}
      </div>
    </main>
  );
}
