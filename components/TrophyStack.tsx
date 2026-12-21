"use client";

import { useEffect, useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Flame, Crown, Eye, PawPrint, Users, Shield, Trophy, ArrowRight, Brain, Shuffle, Forward, Ticket, Bomb, ChevronDown, FastForward, Sparkles, Heart, HeartCrack, Handshake } from "lucide-react";
import type { GameTrophy, Player } from "@/lib/types";
import PlayerAvatar from "@/components/PlayerAvatar";
import CelebrationBurst from "@/components/CelebrationBurst";

const icons = { trust_issues: Shield, faithful_friend: Handshake, backstabber: HeartCrack, too_innocent: Heart, fearless: Flame, professional_dodger: Forward, troublemaker: Bomb, pass_hoarder: Ticket, firefighter: Shield, detective: Eye, usual_suspect: Users, master_of_deception: Crown, bad_luck: Eye, hot_streak: Flame, lucky_charm: Crown, evil_dealer: Crown, participation: Trophy, secret_keeper: Shield, ghost_magnet: Shuffle, loose_lips: Eye, risk_taker: Flame, open_book: Eye, high_roller: Crown, clueless: Brain, unpredictable: Shuffle, mind_reader: Eye, lone_wolf: PawPrint, people_pleaser: Users, most_exposed: Eye, under_the_radar: Shield, main_character: Crown, wild_card: PawPrint, most_exposed_alt: Eye };
const themes = [
  { panel: "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/60", icon: "bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-200", title: "text-amber-900 dark:text-amber-200" },
  { panel: "border-violet-300 bg-violet-50 dark:border-violet-700 dark:bg-violet-950/60", icon: "bg-violet-200 text-violet-900 dark:bg-violet-900 dark:text-violet-200", title: "text-violet-900 dark:text-violet-200" },
  { panel: "border-rose-300 bg-rose-50 dark:border-rose-700 dark:bg-rose-950/60", icon: "bg-rose-200 text-rose-900 dark:bg-rose-900 dark:text-rose-200", title: "text-rose-900 dark:text-rose-200" },
  { panel: "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/60", icon: "bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-200", title: "text-emerald-900 dark:text-emerald-200" },
  { panel: "border-sky-300 bg-sky-50 dark:border-sky-700 dark:bg-sky-950/60", icon: "bg-sky-200 text-sky-900 dark:bg-sky-900 dark:text-sky-200", title: "text-sky-900 dark:text-sky-200" },
];
const AWARD_MS = 1450;
type Props = { trophies: GameTrophy[]; players: Player[]; avatarUrls: Record<string,string>; isHost: boolean; busy: boolean; onReturn: () => void };

// Group ties without duplicating a player's award. Keep the server's order.
export function groupTrophies(trophies: GameTrophy[]): GameTrophy[][] {
  const groups = new Map<string, GameTrophy[]>();
  for (const trophy of trophies) {
    const group = groups.get(trophy.id);
    if (!group) groups.set(trophy.id, [trophy]);
    else if (!group.some(t => t.playerId === trophy.playerId)) group.push(trophy);
  }
  return [...groups.values()];
}
export function trophyStage(elapsed: number, count: number) {
  return Math.min(count, Math.max(0, Math.floor(elapsed / AWARD_MS)));
}
function TrophyGhost({ celebrate }: { celebrate: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 180 180" className={`h-16 w-16 drop-shadow-sm ${celebrate ? "uc-trophy-ghost" : ""}`}>
    <path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5" strokeLinejoin="round"/>
    {celebrate ? <path d="M57 61q8-12 16 0m24 0q8-12 16 0" fill="none" stroke="#4c1d95" strokeWidth="5" strokeLinecap="round"/> : <><ellipse cx="65" cy="59" rx="7" ry="10" fill="#4c1d95"/><ellipse cx="105" cy="59" rx="7" ry="10" fill="#4c1d95"/></>}
    <path d="M70 77Q85 84 100 77Q85 105 70 77Z" fill="#4c1d95"/>
    <g fill="#fbbf24" stroke="#b45309" strokeWidth="3" strokeLinejoin="round"><path d="M64 103H106V117Q106 132 85 135Q64 132 64 117Z"/><path d="M64 108H54V115Q54 125 68 125M106 108H116V115Q116 125 102 125" fill="none"/><path d="M85 135V146M73 146H97" fill="none" strokeLinecap="round"/></g>
    <ellipse cx="57" cy="127" rx="11" ry="7" fill="white" stroke="#a78bfa" strokeWidth="3"/><ellipse cx="113" cy="127" rx="11" ry="7" fill="white" stroke="#a78bfa" strokeWidth="3"/>
  </svg>;
}

export default function TrophyStack(props: Props) {
  const params = useSearchParams();
  const groups = groupTrophies(props.trophies);
  // Roster, avatar and description refreshes must not restart the ceremony.
  const identity = JSON.stringify(groups.map(g => [g[0].id, g.map(t => t.playerId).sort()]));
  return <TrophyCeremony key={identity} {...props} groups={groups} me={params?.get("playerId") || ""}/>;
}

function TrophyCeremony({ groups, players, avatarUrls, isHost, busy, onReturn, me }: Props & { groups: GameTrophy[][]; me: string }) {
  const [stage, setStage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const detailId = useId();
  const count = groups.length;
  const complete = stage >= count;
  const playerName = (id: string) => players.find(p => p.id === id)?.name || "Player";
  const personalCount = groups.filter(g => g.some(t => t.playerId === me)).length;
  const earnedSoFar = groups.slice(0, Math.min(stage + 1, count)).filter(g => g.some(t => t.playerId === me)).length;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const skipForMotion = () => { if (media.matches) setStage(count); };
    skipForMotion();
    media.addEventListener("change", skipForMotion);
    const start = Date.now();
    const advance = () => setStage(previous => Math.max(previous, trophyStage(Date.now() - start, count)));
    const timers = media.matches ? [] : Array.from({length: count}, (_, i) => window.setTimeout(() => setStage(previous => Math.max(previous, i + 1)), (i + 1) * AWARD_MS));
    document.addEventListener("visibilitychange", advance);
    return () => { timers.forEach(window.clearTimeout); media.removeEventListener("change", skipForMotion); document.removeEventListener("visibilitychange", advance); };
  }, [count]);

  const group = groups[stage];
  const activeTheme = themes[stage % themes.length];
  const ActiveIcon = group ? icons[group[0].id as keyof typeof icons] || Trophy : Trophy;
  const personal = Boolean(group?.some(t => t.playerId === me));
  const commonDescription = group && group.every(t => t.description === group[0].description) ? group[0].description : null;

  return <div className="mx-auto mt-2 w-full max-w-xl text-center">
    <style>{`
      @keyframes ucTrophyDrop { 0%{opacity:0;transform:translateY(-22px) scale(.84)} 65%{opacity:1;transform:translateY(2px) scale(1.025)} 100%{opacity:1;transform:none} }
      @keyframes ucTrophyWinner { 0%{opacity:0;transform:scale(.7)} 70%{opacity:1;transform:scale(1.08)} 100%{opacity:1;transform:none} }
      @keyframes ucTrophyGhost { 0%,100%{transform:translateY(0) rotate(-5deg)} 50%{transform:translateY(-7px) rotate(7deg)} }
      @keyframes ucTrophyWall { from{opacity:0;transform:translateY(10px) scale(.96)} to{opacity:1;transform:none} }
      .uc-trophy-drop{animation:ucTrophyDrop .42s cubic-bezier(.2,.75,.25,1) both}
      .uc-trophy-winner{animation:ucTrophyWinner .35s .18s ease-out both}
      .uc-trophy-ghost{animation:ucTrophyGhost .65s ease-in-out infinite}
      .uc-trophy-wall{animation:ucTrophyWall .35s ease-out both}
      @media(prefers-reduced-motion:reduce){.uc-trophy-drop,.uc-trophy-winner,.uc-trophy-ghost,.uc-trophy-wall{animation:none!important}}
    `}</style>
    <header className="mb-3">
      <h2 className="flex items-center justify-center gap-2 text-2xl font-black text-slate-800 dark:text-slate-100"><Trophy className="text-amber-500"/>Trophies!</h2>
      <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-300">{complete ? "The room has spoken." : `Award ${stage + 1} of ${count}`}</p>
      {me && <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900 dark:bg-amber-950 dark:text-amber-200"><Sparkles size={14}/> You earned <span key={complete ? personalCount : earnedSoFar} className="uc-trophy-winner tabular-nums">{complete ? personalCount : earnedSoFar}</span> {(complete ? personalCount : earnedSoFar) === 1 ? "trophy" : "trophies"}</p>}
    </header>

    {!complete && group ? <>
      <div key={group[0].id} className={`uc-trophy-drop relative isolate flex min-h-[240px] flex-col items-center justify-center overflow-hidden rounded-3xl border-2 p-3 shadow-lg sm:p-5 ${activeTheme.panel} ${personal ? "ring-2 ring-amber-400 ring-offset-2 dark:ring-offset-slate-900" : ""}`} aria-live="polite">
        {personal && <CelebrationBurst kind="stars" triggerKey={`personal:${group[0].id}`}/>}
        <div className="pointer-events-none absolute right-1 top-1"><TrophyGhost celebrate={personal}/></div>
        <div className={`relative z-10 mb-2 grid h-16 w-16 place-items-center rounded-2xl shadow-md sm:h-20 sm:w-20 ${activeTheme.icon}`}><ActiveIcon className="h-9 w-9 sm:h-11 sm:w-11"/></div>
        <h3 className={`relative z-10 break-words text-xl font-black leading-tight sm:text-2xl ${activeTheme.title}`}>{group[0].title}</h3>
        {commonDescription && <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-300">{commonDescription}</p>}
        {personal && <p className="mt-1 text-xs font-black uppercase tracking-widest text-amber-700 dark:text-amber-300">You won!</p>}
        <div className="relative z-10 mt-3 flex max-h-40 w-full flex-wrap justify-center gap-x-3 gap-y-2 overflow-y-auto overscroll-contain p-1">
          {group.map(award => <div key={award.playerId} className="uc-trophy-winner flex w-[4.5rem] min-w-0 flex-col items-center gap-1 sm:w-24">
            <PlayerAvatar name={playerName(award.playerId)} src={avatarUrls[award.playerId]} size={group.length > 5 ? "sm" : "md"}/>
            <p className="w-full break-words text-xs font-black leading-tight text-slate-900 dark:text-white">{playerName(award.playerId)}{award.playerId === me ? " (you)" : ""}</p>
            {!commonDescription && <p className="w-full break-words text-[10px] font-semibold text-slate-600 dark:text-slate-300">{award.description}</p>}
          </div>)}
        </div>
        {group.length > 1 && <p className="mt-2 text-xs font-bold text-slate-600 dark:text-slate-300">{group.length} winners</p>}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5" aria-label={`${stage + 1} of ${count} awards`}>
        {groups.map((g, i) => {
          const MiniIcon = icons[g[0].id as keyof typeof icons] || Trophy;
          return <span key={g[0].id} title={i <= stage ? g[0].title : "Upcoming award"} className={`grid h-8 w-8 place-items-center rounded-lg transition-colors motion-reduce:transition-none ${i === stage ? "bg-amber-200 text-amber-900 ring-2 ring-amber-400 dark:bg-amber-900 dark:text-amber-200" : i < stage ? themes[i % themes.length].icon : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"}`}>
            {i <= stage ? <MiniIcon key={i < stage ? "settled" : "active"} size={16} className={i < stage ? "uc-trophy-wall" : ""}/> : <span className="h-1.5 w-1.5 rounded-full bg-current"/>}
          </span>;
        })}
      </div>
      <button type="button" onClick={() => setStage(count)} className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"><FastForward size={16}/> Skip ceremony</button>
    </> : <>
      {count === 0 ? <p className="rounded-2xl bg-slate-100 p-4 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">No trophies awarded this game.</p> : <div className="grid grid-cols-2 items-start gap-2 sm:gap-3">
        {groups.map((g, i) => {
          const award = g[0];
          const Icon = icons[award.id as keyof typeof icons] || Trophy;
          const theme = themes[i % themes.length];
          const won = g.some(t => t.playerId === me);
          const open = expanded === award.id;
          const detail = `${detailId}-${i}`;
          // Prefer the viewer's avatar in the preview; full list keeps original order.
          const preview = won ? [...g.filter(t => t.playerId === me), ...g.filter(t => t.playerId !== me)] : g;
          const visible = preview.slice(0, 3);
          return <article key={award.id} className={`uc-trophy-wall relative min-w-0 rounded-2xl border p-2 shadow-sm sm:p-3 ${theme.panel} ${won ? "ring-2 ring-amber-400" : ""}`} style={{animationDelay: `${Math.min(i, 8) * 55}ms`}}>
            <div className="relative flex w-full min-w-0 flex-col items-center gap-1.5 rounded-xl">
              <button type="button" aria-label={`${open ? "Hide" : "View"} ${award.title} details, ${g.length} ${g.length === 1 ? "winner" : "winners"}`} aria-expanded={open} aria-controls={detail} onClick={() => setExpanded(open ? null : award.id)} className="absolute inset-0 z-10 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"/>
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${theme.icon}`}><Icon size={24}/></span>
              <span className={`flex min-h-8 w-full items-center justify-center break-words text-sm font-black leading-tight [overflow-wrap:anywhere] ${theme.title}`}>{award.title}</span>
              <div className="flex h-9 items-center justify-center -space-x-2" aria-hidden="true">
                {visible.map(t => <div key={t.playerId} className="relative flex h-8 w-8 shrink-0 items-center justify-center"><div className="origin-center scale-[.8]"><PlayerAvatar name={playerName(t.playerId)} src={avatarUrls[t.playerId]} size="sm"/></div></div>)}
                {g.length > visible.length && <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white bg-slate-700 text-[10px] font-black text-white dark:border-slate-600">+{g.length - visible.length}</span>}
              </div>
              <span className="w-full truncate text-xs font-bold text-slate-700 dark:text-slate-200" title={g.map(t => playerName(t.playerId)).join(", ")}>{g.length === 1 ? playerName(award.playerId) : `${g.length} winners`}</span>
              {won && <span className="text-[10px] font-black uppercase tracking-wide text-amber-700 dark:text-amber-300">Your trophy</span>}
              <span className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">{open ? "Hide details" : "View details"}<ChevronDown size={12} className={open ? "rotate-180" : ""}/></span>
            </div>
            <div id={detail} hidden={!open} className="mt-2 space-y-2 border-t border-slate-300/70 pt-2 text-left dark:border-slate-600">
              {g.map(t => <div key={t.playerId} className="min-w-0 rounded-lg bg-white/70 p-2 dark:bg-slate-900/60"><p className="break-words text-xs font-black text-slate-800 dark:text-white">{playerName(t.playerId)}{t.playerId === me ? " (you)" : ""}</p><p className="mt-0.5 break-words text-[11px] font-semibold text-slate-600 dark:text-slate-300">{t.description}</p></div>)}
            </div>
          </article>;
        })}
      </div>}
      {isHost ? <button type="button" onClick={onReturn} disabled={busy} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-500 px-4 py-3 text-lg font-black text-white shadow-md disabled:cursor-not-allowed disabled:opacity-60">{busy ? "Returning..." : "Return to Lobby"}<ArrowRight/></button> : <p className="mt-4 text-sm font-bold text-sky-700 dark:text-sky-300">Waiting for host to return to lobby...</p>}
    </>}
  </div>;
}
