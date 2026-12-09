"use client";
import { useEffect, useState } from "react";
import { Ghost } from "lucide-react";
import PlayerAvatar from "@/components/PlayerAvatar";
import { getParanoiaQuestion, returnParanoiaToLobby } from "@/lib/paranoia";
import type { Room, Player } from "@/lib/types";
export default function ParanoiaAftershock({room, players, avatarUrls, isHost}: {room: Room; players: Player[]; avatarUrls: Record<string,string>; isHost: boolean}) {
 const pick = room.paranoia_aftershock_pick!;
 const [ready,setReady] = useState(false);
 const [question,setQuestion] = useState("");
 const [error,setError] = useState("");
 const [busy,setBusy] = useState(false);
 useEffect(() => {
   const end = Date.parse(room.paranoia_aftershock_at!) + 2400;
   const sync = () => setReady(window.matchMedia("(prefers-reduced-motion: reduce)").matches || Date.now() >= end);
   sync(); const timer = window.setTimeout(sync, Math.max(0, Math.min(2400,end-Date.now())));
   document.addEventListener("visibilitychange",sync);
   return () => {window.clearTimeout(timer);document.removeEventListener("visibilitychange",sync);};
 },[room.paranoia_aftershock_at]);
 useEffect(() => {if (!ready) return; let active = true; getParanoiaQuestion(pick.questionId).then(({data,error})=>{if(active){if(error || !data) setError("Could not load the secret. Refresh to retry."); else setQuestion(data.question);}});return ()=>{active=false;};},[ready,pick.questionId]);
 const name=players.find(p=>p.id===pick.playerId)?.name || "Former player";
 return <div className="mt-6 rounded-3xl bg-violet-50 p-5 text-violet-950 dark:bg-violet-950 dark:text-white shadow-xl">
 <style>{`
 @keyframes afterGhostTravel {
   0% { transform: translateX(-150%) rotate(-9deg); opacity: 0; }
   12% { opacity: 1; }
   65% { transform: translateX(12%) rotate(4deg); }
   100% { transform: translateX(0) rotate(0); opacity: 1; }
 }
 @keyframes afterGhostFloat {
   0%,100% { transform: translateY(0); }
   50% { transform: translateY(-9px); }
 }
 @keyframes afterflip {
   from { transform: perspective(600px) rotateY(85deg); opacity: 0; }
   to { transform: perspective(600px) rotateY(0); opacity: 1; }
 }
 .after-ghost-travel { animation: afterGhostTravel 2.4s cubic-bezier(.2,.7,.25,1) both; }
 .after-ghost-float { animation: afterGhostFloat 1.2s ease-in-out 2; }
 .after-flip { animation: afterflip 350ms ease-out both; }
 @media(prefers-reduced-motion:reduce){.after-ghost-travel,.after-ghost-float,.after-flip{animation:none}}
 `}</style>
 <Ghost className="mx-auto h-10 w-10 text-violet-600 dark:text-violet-300"/><h1 className="mt-2 text-4xl font-black">FINAL HAUNT</h1><p className="mt-2 text-violet-700 dark:text-violet-200">You thought your secrets were safe...</p>
 {!ready ?<>
 <div className="relative mx-auto my-5 flex h-52 w-full items-center justify-center overflow-hidden" aria-hidden="true">
   <div className="after-ghost-travel w-44 shrink-0">
     <div className="after-ghost-float">
       <svg viewBox="0 0 180 180" className="w-full drop-shadow-lg" fill="none">
         <path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="4" strokeLinejoin="round" />
         <ellipse cx="70" cy="59" rx="7" ry="10" fill="#4c1d95" />
         <ellipse cx="110" cy="59" rx="7" ry="10" fill="#4c1d95" />
         <path d="M83 77q7 8 14 0" stroke="#4c1d95" strokeWidth="3" strokeLinecap="round" />
         <g transform="rotate(-7 90 120)">
           <rect x="56" y="87" width="68" height="76" rx="10" fill="#7c3aed" stroke="#ddd6fe" strokeWidth="3" />
           <text x="90" y="140" textAnchor="middle" fontSize="45" fontWeight="900" fill="white">?</text>
         </g>
         <ellipse cx="57" cy="116" rx="12" ry="8" fill="white" stroke="#a78bfa" strokeWidth="2" />
         <ellipse cx="124" cy="116" rx="12" ry="8" fill="white" stroke="#a78bfa" strokeWidth="2" />
       </svg>
     </div>
   </div>
 </div>
 <p className="font-bold text-violet-700 dark:text-violet-200">A little ghost found one last secret...</p>
 </> : <div className="after-flip mt-6 rounded-2xl bg-white p-5 shadow-md dark:bg-violet-800"><p className="text-sm font-bold text-violet-700 dark:text-violet-200">ROUND {pick.stage} · ONE LAST SECRET</p><h2 className="my-5 break-words text-2xl font-black">{question || (error ? "Secret unavailable" : "Loading secret...")}</h2><div className="flex justify-center"><PlayerAvatar name={name} src={avatarUrls[pick.playerId]} size="md" /></div><p className="mt-2 text-sm">Originally answered by</p><p className="text-xl font-black">{name}</p></div>}
 {error && <p className="mt-3 text-rose-700 dark:text-pink-200">{error}</p>}
 {ready && (isHost ? <button disabled={busy} className={`mt-5 w-full rounded-2xl p-4 font-black text-white disabled:cursor-not-allowed ${busy ? "bg-emerald-700 ring-4 ring-emerald-200 dark:ring-emerald-900" : "bg-emerald-500"}`} onClick={async()=>{setBusy(true);try{await returnParanoiaToLobby(room.id);}catch(e){setError(e instanceof Error?e.message:"Could not return to lobby");setBusy(false);}}}>{busy ? "Returning..." : "Return to Lobby"}</button>:<p className="mt-5">Waiting for the host...</p>)}
 </div>;
}
