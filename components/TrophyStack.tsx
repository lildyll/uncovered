"use client";
import { useEffect, useState } from "react";
import { Flame, Crown, Eye, PawPrint, Users, Shield, Trophy, ArrowRight, Brain, Shuffle } from "lucide-react";
import type { GameTrophy, Player } from "@/lib/types";
import PlayerAvatar from "@/components/PlayerAvatar";
import CelebrationBurst from "@/components/CelebrationBurst";
const icons = { detective: Eye, usual_suspect: Users, master_of_deception: Crown, bad_luck: Eye, hot_streak: Flame, lucky_charm: Crown, evil_dealer: Crown, participation: Trophy, secret_keeper: Shield, ghost_magnet: Shuffle, loose_lips: Eye, risk_taker: Flame, open_book: Eye, high_roller: Crown, clueless: Brain, unpredictable: Shuffle, mind_reader: Eye, lone_wolf: PawPrint, people_pleaser: Users, most_exposed: Eye, under_the_radar: Shield, main_character: Crown, wild_card: PawPrint, most_exposed_alt: Eye };
export default function TrophyStack({ trophies, players, avatarUrls, isHost, busy, onReturn }: {
 trophies: GameTrophy[]; players: Player[]; avatarUrls: Record<string,string>; isHost: boolean; busy: boolean; onReturn: () => void;
}) {
 const groups: GameTrophy[][] = [];
 for (const trophy of trophies) {
   const group = groups.find(g => g[0].id === trophy.id);
   if (group) {
     if (!group.some(t => t.playerId === trophy.playerId)) group.push(trophy);
   } else groups.push([trophy]);
 }
 const [shown, setShown] = useState(0);
 const trophyKey = JSON.stringify(groups.map(g => g.map(t => [t.id, t.playerId])));
 const groupCount = groups.length;
 const [reduced, setReduced] = useState(false);
 useEffect(() => {
   const media = window.matchMedia("(prefers-reduced-motion: reduce)");
   setReduced(media.matches);
   const refresh = () => setReduced(media.matches);
   media.addEventListener("change", refresh);
   return () => media.removeEventListener("change", refresh);
 }, []);
 useEffect(() => {
   if (reduced) { setShown(groupCount); return; }
   setShown(0);
   const started = Date.now();
   const timers = Array.from({ length: groupCount }, (_, index) => window.setTimeout(() => setShown(index + 1), 400 + index * 1250));
   const onFocus = () => setShown(Math.min(groupCount, Math.max(0, Math.floor((Date.now() - started - 400) / 1250) + 1)));
   document.addEventListener("visibilitychange", onFocus);
   return () => { timers.forEach(window.clearTimeout); document.removeEventListener("visibilitychange", onFocus); };
 }, [trophyKey, reduced, groupCount]);
 return <div className="mt-2">
   <div className="mb-5 flex items-center justify-center gap-2 text-2xl font-black text-slate-800 dark:text-slate-100"><Trophy className="text-amber-500"/>Trophies!</div>
   <p className="mb-6 font-semibold text-slate-500 dark:text-slate-300">The room has spoken.</p>
   <div className="flex flex-col gap-3" aria-live="polite">
     {groups.slice(0,shown).reverse().map((group,i) => {
       const t = group[0];
       const player = players.find(p => p.id === t.playerId);
       const Icon = icons[t.id as keyof typeof icons] || Trophy;
       return <div key={t.id} className={`${!reduced && i === 0 ? "trophy-land" : ""} relative isolate rounded-3xl border border-amber-200 bg-gradient-to-r from-amber-100 to-rose-100 p-4 shadow-lg dark:border-amber-800 dark:from-slate-800 dark:to-indigo-950`}>
         {shown === groupCount && i === 0 && !reduced && <CelebrationBurst kind="stars" triggerKey={group.map(t => `${t.id}:${t.playerId}`).join("|")} />}
         {group.length > 1 ? (
           <div className="relative z-10 space-y-3">
             <div className="flex items-center justify-center gap-2">
               <div className="rounded-2xl bg-amber-200 p-2 text-amber-800 dark:bg-amber-900 dark:text-amber-200"><Icon className="h-7 w-7"/></div>
               <p className="text-lg font-black uppercase tracking-wide text-amber-800 dark:text-amber-300">{t.title}</p>
             </div>
             <div className="grid grid-cols-2 gap-2">
               {group.map(award => {
                 const winner = players.find(p => p.id === award.playerId);
                 return <div key={award.playerId} className="flex min-w-0 flex-col items-center gap-2 rounded-2xl bg-white/60 p-3 text-center dark:bg-slate-900/50">
                   <PlayerAvatar name={winner?.name || "Player"} src={avatarUrls[award.playerId]} size="md" />
                   <p className="w-full break-words text-lg font-black text-slate-900 dark:text-white">{winner?.name || "Player"}</p>
                   <p className="break-words text-xs font-semibold text-slate-600 dark:text-slate-300">{award.description}</p>
                 </div>;
               })}
             </div>
           </div>
         ) : <div className="relative z-10 flex items-center gap-3 text-left">
           <div className="rounded-2xl bg-amber-200 p-2 text-amber-800 dark:bg-amber-900 dark:text-amber-200"><Icon className="h-7 w-7"/></div>
           <div className="shrink-0"><PlayerAvatar name={player?.name || "Player"} src={avatarUrls[t.playerId]} size="md" /></div>
           <div className="min-w-0 flex-1"><p className="text-xs font-black uppercase tracking-wide text-amber-800 dark:text-amber-300">{t.title}</p><p className="break-words text-xl font-black text-slate-900 dark:text-white">{player?.name || "Player"}</p><p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t.description}</p></div>
         </div>}
       </div>;
     })}
   </div>
   {shown >= groupCount && (isHost ? <button onClick={onReturn} disabled={busy} className={`mt-7 flex w-full items-center justify-center gap-2 rounded-3xl px-6 py-5 text-xl font-black text-white disabled:cursor-not-allowed ${busy ? "scale-[1.02] bg-emerald-700 ring-4 ring-emerald-200 dark:ring-emerald-900" : "bg-gradient-to-r from-emerald-400 to-green-500"}`}>{busy ? "Returning..." : "Return to Lobby"}<ArrowRight /></button> : <p className="mt-7 font-bold text-sky-700 dark:text-sky-300">Waiting for host to return to lobby...</p>)}
 </div>;
}
