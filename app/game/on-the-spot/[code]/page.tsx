"use client";
import {useState,useEffect,useRef} from 'react';
import {useParams,useSearchParams} from 'next/navigation';
import {Target,ArrowRight} from 'lucide-react';
import {supabase} from '@/lib/supabase';
import {useRoomSync} from '@/lib/use-room-sync';
import {useGameRoster} from '@/lib/use-game-roster';
import type {Room} from '@/lib/types';
import {useRoomAvatarUrls} from '@/lib/use-room-avatar-urls';
import PlayerAvatar from '@/components/PlayerAvatar';
import TestBotControls from "@/components/TestBotControls";
import { GamePolishStyles, VoteProgress, WaitingGhost } from "@/components/GamePolish";
import HostMenu from '@/components/HostMenu';
import ConnectionStatus from '@/components/ConnectionStatus';
import TrophyStack from '@/components/TrophyStack';
import ResultCelebration from '@/components/ResultCelebration';
import CelebrationBurst from '@/components/CelebrationBurst';
import {formatShotValue} from '@/lib/party';
export default function SpotPage(){
 const {code}=useParams<{code:string}>(); const params=useSearchParams(); const id=params.get('playerId')||''; const name=params.get('name')||'Player'; const host=params.get('host')==='true';
 const [room,setRoom]=useState<Room|null>(null); const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const lock=useRef(false);
 const [impactKey,setImpactKey]=useState(''); const waitingKey=useRef('');
 const [slider,setSlider]=useState(5); const [shown,setShown]=useState('');
 const players=useGameRoster(room?.id||'');
 const avatars=useRoomAvatarUrls(room?.id||'',players);
 const sync=useRoomSync(code,async snapshot=>{
  if(!snapshot.game_started&&snapshot.game_phase==='lobby'){window.location.replace(`/${host?'host':'room'}/${code}?name=${encodeURIComponent(name)}&playerId=${encodeURIComponent(id)}`);return;}
  setRoom(snapshot);
 });
 const state=room?.spot_state; const key=state?`${state.session}:${room?.current_round}`:''; const [confirmed,setConfirmed]=useState(''); const [pendingAnswer,setPendingAnswer]=useState<string|null>(null); const submitLock=useRef(false); const activeKey=useRef(key);activeKey.current=key; const resultKey=state?.phase==='results'?key:'';
 useEffect(()=>{setSlider(5);},[key]);
 useEffect(()=>{if(!resultKey)return; const t=window.setTimeout(()=>setShown(resultKey),window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:1000);return()=>window.clearTimeout(t);},[resultKey]);
 useEffect(()=>{
  if(state?.phase==='answer' && id!==state.subject) waitingKey.current=key;
  if(state?.phase!=='guess'||id===state.subject||waitingKey.current!==key)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){waitingKey.current='';return;}
  setImpactKey(key);
  const timer=window.setTimeout(()=>{waitingKey.current='';setImpactKey('');},750);
  return()=>window.clearTimeout(timer);
 },[key,state?.phase,state?.subject,id]);
 async function action(fn:string,args:Record<string,unknown>={}){if(!room||lock.current)return;lock.current=true;setBusy(true);setError('');try{const {error}=await supabase.rpc(fn,{rid:room.id,...args});if(error)throw new Error(error.message);sync.reconnect();}catch(e){setError(e instanceof Error?e.message:'Try again.');sync.reconnect();}finally{lock.current=false;setBusy(false);}}
 const session=state?.session; const round=room?.current_round;
 // Reconcile departures and missed notifications on the host, without advancing a completed round.
 useEffect(()=>{if(!host||!session||!room?.id)return;const rid=room.id;const tick=()=>{void supabase.rpc('spot_reconcile',{rid,session_id:session});};const timer=window.setInterval(tick,5000);return()=>window.clearInterval(timer);},[host,session,room?.id]);
 if(!room||!state)return <main className="p-6 text-center"><ConnectionStatus {...sync}/><p>Connecting...</p></main>;
 const subject=players.find(p=>p.id===state.subject); const mine=id===state.subject; const done=state.submitted.includes(id)||confirmed===key; const canAnswer=!done&&(state.phase==='answer'?mine:state.phase==='guess'&&!mine); const revealed=shown===key; const shots=room.current_question_type==='how_many_shots'; const label=(v:string)=>shots?(/\bshots\b/i.test(room.current_question||'')?formatShotValue(Number(v)):Number(v)>=11?'10+':v):v;
 const options=[room.option_one,room.option_two].filter((v):v is string=>v!==null); const counts=state.counts||{};const total=Object.values(counts).reduce((a,b)=>a+b,0);const average=total?Object.entries(counts).reduce((a,[v,n])=>a+Number(v)*n,0)/total:0;
 const impact=state.phase==='guess'&&!mine&&impactKey===key;
 const predictors=players.filter(player=>player.id!==state.subject);
 const predictionCount=predictors.filter(player=>state.submitted.includes(player.id)).length;
 const submit=async(answer:string)=>{if(submitLock.current||!canAnswer)return;submitLock.current=true;setPendingAnswer(answer);setError('');try{const {error}=await supabase.rpc('spot_submit',{rid:room.id,session_id:state.session,round_no:round,answer,player_id:id});if(error)throw new Error(error.message);if(activeKey.current===key)setConfirmed(key);}catch(e){if(activeKey.current===key)setError(e instanceof Error?e.message:'Could not save. Try again.');}finally{submitLock.current=false;setPendingAnswer(null);sync.reconnect();}};
 return <main className="relative flex h-dvh flex-col items-center overflow-hidden bg-gradient-to-br from-sky-300 via-sky-200 to-cyan-100 px-3 pt-16 pb-3 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950">
 <style>{`@keyframes spotFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}} @keyframes spotArrow{0%{transform:translate(110px,-110px);opacity:0}15%{opacity:1}60%,100%{transform:translate(0,0);opacity:1}} @keyframes spotHit{0%,55%{transform:scale(1)}70%{transform:scale(.91) rotate(-5deg)}85%{transform:scale(1.04)}100%{transform:scale(1)}} .spot-float{animation:spotFloat 2s ease-in-out infinite}.spot-arrow{animation:spotArrow 750ms ease-out both}.spot-hit{animation:spotHit 750ms ease-out both}@keyframes spotWave{0%,20%,100%{transform:translateY(0)}10%{transform:translateY(-4px)}} .spot-wave{animation:spotWave 2s ease-in-out infinite} @keyframes spotCorrect{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-4px)}40%,80%{transform:translateX(4px)}} .spot-correct{animation:spotCorrect 380ms ease-out both} .shot-slider::-webkit-slider-runnable-track{height:14px;border-radius:999px;background:#f9a8d4}.shot-slider::-webkit-slider-thumb{appearance:none;width:36px;height:36px;margin-top:-11px;border-radius:50%;background:#f43f5e;border:3px solid white;box-shadow:0 2px 6px #0003}.shot-slider::-moz-range-track{height:14px;border-radius:999px;background:#f9a8d4}.shot-slider::-moz-range-thumb{width:36px;height:36px;border-radius:50%;background:#f43f5e;border:3px solid white} @media(prefers-reduced-motion:reduce){.spot-float,.spot-arrow,.spot-hit,.spot-wave,.spot-correct{animation:none}}`}</style>
 <GamePolishStyles />
 <HostMenu roomId={room.id} game="on_the_spot" isHost={host}/>
      {room.is_test_room && host && <TestBotControls room={room} isHost={host} />}
 {!room.trophy_phase&&<p className="mb-2 text-sm font-bold text-sky-800 dark:text-sky-200">Round {round} / {state.total}</p>}
 <section className="flex min-h-0 w-full max-w-2xl flex-1 flex-col rounded-3xl bg-white/80 p-3 text-center shadow-xl dark:bg-slate-900">
 <ConnectionStatus {...sync}/>
 {room.trophy_phase?<div className="min-h-0 flex-1 overflow-y-auto"><TrophyStack trophies={(room.game_trophies||[]).map(t=>{const match=t.description.match(/^(\d+)% prediction score$/);return match?{...t,description:t.id==='unpredictable'?`Others predicted you with ${match[1]}% accuracy.`:`You predicted others with ${match[1]}% accuracy.`}:t;})} players={players} avatarUrls={avatars} isHost={host} busy={busy} onReturn={()=>void action('spot_end')}/></div>:<>
 <div className="flex items-center justify-center gap-2 font-black text-amber-600 dark:text-amber-300"><Target/>ON THE SPOT</div>
 <div className="mt-2 flex flex-col items-center gap-1"><PlayerAvatar name={subject?.name||'Player'} src={avatars[state.subject]} size="md"/><p className="font-black">{mine?"You're on the spot!":`${subject?.name||'Player'} is on the spot!`}</p></div>
 <h1 key={key} className={`mt-2 text-2xl font-black leading-tight ${state.phase!=='results'?"uncovered-question-enter":""}`}>{room.current_question}</h1>
 <div key={key} className={`mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-1 ${state.phase!=='results'?"uncovered-question-enter":""}`}>
 {state.phase==='results'?<>
 {revealed&&<ResultCelebration roundKey={key} uncovered={Boolean(room.current_result_uncovered)}/>}
 {shots?<div className="grid flex-1 grid-cols-2 gap-2"><div className="flex flex-col justify-center rounded-3xl bg-white p-3 dark:bg-slate-800"><p>Average guess</p><p className="text-3xl font-black">{average.toFixed(1)}</p></div><div className={`flex flex-col justify-center rounded-3xl bg-emerald-100 p-3 dark:bg-emerald-950 ${revealed?"spot-correct":""}`}><p>Actual answer</p><p className="text-3xl font-black">{revealed?label(state.actual||'0'):'?'}</p></div></div>:options.map(option=>{const correct=revealed&&option===state.actual;const n=counts[option]||0;return <div key={option} className={`relative isolate flex min-h-24 flex-1 flex-col justify-center rounded-3xl p-4 ${correct?'spot-correct bg-emerald-100 ring-2 ring-emerald-400 dark:bg-emerald-950':'bg-white dark:bg-slate-800'}`}><div className="flex justify-between gap-2 text-xl font-black"><span>{option}</span><span>{total?Math.round(n/total*100):0}%</span></div><div className="mt-2 h-3 rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full rounded-full bg-violet-500" style={{width:`${total?n/total*100:0}%`}}/></div><p className="mt-2 min-h-6 font-bold text-emerald-600 dark:text-emerald-300">{correct?'Actual answer':''}</p>{correct&&n===total&&total>0&&<CelebrationBurst kind="confetti" triggerKey={key}/>}</div>;})}
 {revealed&&room.current_result_uncovered&&state.guesses?.map(g=><div key={g.player_id} className="flex items-center justify-between rounded-xl bg-white p-2 dark:bg-slate-800"><span>{players.find(p=>p.id===g.player_id)?.name||'Player'}</span><b>{label(g.answer)}</b></div>)}
 </>:<div className={`relative flex flex-1 flex-col gap-3 ${(!canAnswer||impact)?"min-h-[15rem]":"min-h-0"}`}>
 {shots?<div className="flex flex-1 flex-col justify-center rounded-3xl bg-white p-4 shadow-md dark:bg-slate-800"><p className="flex min-h-[6.5rem] items-center justify-center break-words text-4xl font-black leading-tight text-rose-500">{label(String(slider))}</p><p className="mt-2 font-bold text-slate-500">{/\bshots\b/i.test(room.current_question||'')?(slider===1?'shot':'shots'):''}</p><input aria-label="Prediction" type="range" min={0} max={11} step={1} value={slider} disabled={!canAnswer||impact||pendingAnswer!==null} onChange={e=>setSlider(Number(e.target.value))} className="shot-slider mt-3 h-12 w-full touch-none appearance-none bg-transparent"/><div className="mt-2 flex justify-between text-sm font-black text-slate-400"><span>0</span><span>5</span><span>10+</span></div></div>:options.map((option,i)=><button key={option} disabled={!canAnswer||impact||pendingAnswer!==null} onClick={()=>void submit(option)} className={`min-h-24 flex-1 break-words rounded-3xl p-4 text-2xl font-black text-white shadow-lg ${i?'bg-gradient-to-r from-pink-400 to-rose-500':'bg-gradient-to-r from-violet-400 to-purple-500'}`}>{players.find(p=>p.name===option)&&<span className="mb-2 flex justify-center"><PlayerAvatar name={option} src={avatars[players.find(p=>p.name===option)!.id]} size="md"/></span>}{pendingAnswer===option?'Saving…':option}</button>)}
 {(!canAnswer||impact)&&<div className="absolute inset-0 z-20 isolate flex flex-col items-center justify-center gap-2 rounded-3xl bg-white/55 p-2 dark:bg-slate-950/55 pointer-events-none"><svg viewBox="0 0 200 200" className={`relative z-10 h-28 w-28 shrink-0 max-w-full sm:h-40 sm:w-40 ${impact?'spot-hit':'spot-float'}`} aria-hidden="true"><circle cx="100" cy="100" r="76" fill="#f59e0b" opacity=".15"/><circle cx="100" cy="100" r="60" fill="#f59e0b"/><circle cx="100" cy="100" r="44" fill="#fff7ed"/><circle cx="100" cy="100" r="29" fill="#f59e0b"/><circle cx="100" cy="100" r="13" fill="#fff7ed"/>{impact&&<g className="spot-arrow" stroke="#7c3aed" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"><path d="M100 100 L166 34 M100 100 L104 79 M100 100 L121 96 M151 49 L150 30 M151 49 L170 50" fill="none"/></g>}</svg><p role="status" className="relative z-10 rounded-xl bg-white/95 px-3 py-2 text-lg font-black text-amber-700 shadow dark:bg-slate-900 dark:text-amber-300">{(impact?'Locked in!':state.phase==='answer'?`Waiting for ${subject?.name||'the player'}...`:'Waiting for predictions...').split('').map((c,i)=><span aria-hidden="true" key={i} className="spot-wave inline-block" style={{animationDelay:`${i*45}ms`}}>{c===' '?'\u00a0':c}</span>)}<span className="sr-only">{impact?'Locked in!':state.phase==='answer'?'Waiting for answer':'Waiting for predictions'}</span></p>
 {state.phase==='guess'&&!impact&&<>
   <WaitingGhost roundKey={key}/>
   <div className="relative z-10 max-w-full rounded-xl bg-white/95 px-3 py-2 shadow dark:bg-slate-900">
     <VoteProgress answered={predictionCount} total={predictors.length} label="predicted"/>
   </div>
 </>}
 </div>}
 </div>}
 </div>
 <footer className="shrink-0 pt-2">{shots&&canAnswer&&!impact&&state.phase!=="results"&&<button disabled={pendingAnswer!==null} onClick={()=>void submit(String(slider))} className="w-full rounded-3xl bg-gradient-to-r from-rose-400 to-pink-500 px-4 py-3 text-xl font-black text-white disabled:opacity-60">Lock In {label(String(slider))}</button>}{state.phase==='results'&&(host?<button disabled={busy||!revealed} onClick={()=>void action('spot_next',{session_id:state.session,round_no:round})} className="flex w-full items-center justify-center gap-2 rounded-3xl bg-emerald-500 p-3 text-xl font-black text-white disabled:opacity-50">{round===state.total?'Finish Game':'Next Question'}<ArrowRight/></button>:<p>Waiting for host...</p>)}{state.phase==='guess'&&canAnswer&&<p className="font-bold">Guess their answer!</p>}</footer></>}
 {pendingAnswer!==null&&<p role="status" className="text-xs font-bold">Saving your answer…</p>}{error&&<p role="alert" className="text-red-500">{error}</p>}<p className="mt-1 text-xs text-slate-500">Playing as {name}</p></section></main>;
}
