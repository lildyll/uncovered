"use client";
import {useEffect,useRef,useState} from 'react';
import {useParams,useSearchParams} from 'next/navigation';
import {Spade,Diamond,Lock} from 'lucide-react';
import {supabase} from '@/lib/supabase';
import {useRoomSync} from '@/lib/use-room-sync';
import {useGameRoster} from '@/lib/use-game-roster';
import {submissionContext,useSubmission,useConcurrentBots} from '@/lib/concurrent-submissions';
import {pockets,pocketColor} from '@/lib/red-or-black';
import type {Room} from '@/lib/types';
import HostMenu from '@/components/HostMenu';
import ConnectionStatus from '@/components/ConnectionStatus';
import TrophyStack from '@/components/TrophyStack';
import PlayerAvatar from '@/components/PlayerAvatar';
import {useRoomAvatarUrls} from '@/lib/use-room-avatar-urls';
import {GamePolishStyles,VoteProgress} from '@/components/GamePolish';
import ResultCelebration from '@/components/ResultCelebration';
import CelebrationBurst from '@/components/CelebrationBurst';
const step=360/39;
const pt=(a:number,r:number)=>[160+Math.sin(a*Math.PI/180)*r,160-Math.cos(a*Math.PI/180)*r];
const fills={red:'#be123c',black:'#111827',green:'#15803d'};
function Ghost({peek=false}:{peek?:boolean}){return <svg aria-hidden="true" viewBox={peek?'0 0 180 78':'0 0 180 180'} className="h-full w-full"><path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5"/><ellipse cx="65" cy="59" rx="7" ry="10" fill="#4c1d95"/><ellipse cx="105" cy="59" rx="7" ry="10" fill="#4c1d95"/>{!peek&&<><path d="M70 77 Q85 84 100 77 Q85 105 70 77Z" fill="#4c1d95"/><path d="M85 112 L62 100 L62 124 Z M85 112 L108 100 L108 124 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="3"/></>}</svg>}
function Roulette({pocket,spinAt}:{pocket?:number;spinAt?:number}){
 const rotor=useRef<SVGGElement>(null),ball=useRef<SVGCircleElement>(null);
 const [settled,setSettled]=useState(false);
 useEffect(()=>{
   const wheel=rotor.current,marker=ball.current;if(!wheel||!marker)return;
   let frame=0;setSettled(false);
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   const tick=()=>{
     const t=pocket===undefined||!spinAt?0:reduced?1:Math.min(1,Math.max(0,(Date.now()-spinAt)/4500));
     const ease=1-(1-t)**2;
     const rotation=(2520-(pocket??0)*step)*ease;
     const ballAngle=-2880*ease;
     const radius=143-21*Math.max(0,(t-.65)/.35)+Math.sin(t*Math.PI*18)*2*(1-t);
     const [x,y]=pt(ballAngle,radius);
     wheel.setAttribute('transform',`rotate(${rotation} 160 160)`);
     marker.setAttribute('cx',String(x));marker.setAttribute('cy',String(y));
     if(pocket!==undefined&&spinAt&&t<1)frame=requestAnimationFrame(tick);
     else if(t===1)setSettled(true);
   };
   tick();return()=>cancelAnimationFrame(frame);
 },[pocket,spinAt]);
 return <div className="relative mx-auto w-full max-w-[320px] overflow-hidden"><svg viewBox="0 0 320 320" className="block w-full" role="img" aria-label="Roulette wheel"><circle cx="160" cy="160" r="155" fill="#78350f" stroke="#fbbf24" strokeWidth="5"/><g ref={rotor}>{pockets.map((n,i)=>{const a=pt((i-.5)*step,139),b=pt((i+.5)*step,139),t=pt(i*step,126);return <g key={n}><path d={`M160 160 L${a.join(' ')} A139 139 0 0 1 ${b.join(' ')} Z`} fill={fills[pocketColor(n)]} stroke={settled&&i===pocket?'white':'#d4af37'} strokeWidth={settled&&i===pocket?3:1}/><text x={t[0]} y={t[1]+3} fontSize="9" fill="white" fontWeight="bold" textAnchor="middle" transform={`rotate(${i*step} ${t[0]} ${t[1]})`}>{n}</text></g>;})}<circle cx="160" cy="160" r="104" fill="#92400e" stroke="#fbbf24" strokeWidth="3"/><circle cx="160" cy="160" r="70" fill="#78350f" stroke="#d97706" strokeWidth="3"/><path d="M160 110V210M110 160H210" stroke="#fbbf24" strokeWidth="9" strokeLinecap="round"/><circle cx="160" cy="160" r="15" fill="#fbbf24" stroke="#fde68a" strokeWidth="3"/></g><circle ref={ball} cx={160} cy={17} r="6" fill="white" stroke="#cbd5e1" strokeWidth="2"/></svg><div className={`pointer-events-none absolute bottom-0 right-0 h-24 w-24 ${spinAt?'rb-throw':'rb-float'}`}><Ghost/></div></div>;
}
function Waiting({message,answered,total}:{message:string;answered:number;total:number}){return <div className="flex flex-1 flex-col items-center justify-center gap-4"><div className="rb-float relative h-24 w-28"><div className="absolute left-2 top-2 grid h-16 w-16 place-items-center rounded-full border-4 border-dashed border-white bg-rose-600 text-white shadow-lg"><Diamond/></div><div className="absolute bottom-1 right-1 grid h-16 w-16 place-items-center rounded-full border-4 border-dashed border-white bg-slate-900 text-white shadow-lg"><Spade/></div></div><p className="font-black" role="status" aria-label={message}>{message.split('').map((c,i)=><span aria-hidden="true" key={i} className="rb-wave inline-block" style={{animationDelay:`${i*45}ms`}}>{c===' '?'\u00a0':c}</span>)}</p><VoteProgress answered={answered} total={total}/></div>}
export default function RedBlackPage(){
 const {code}=useParams<{code:string}>();const params=useSearchParams();const id=params.get('playerId')||'',name=params.get('name')||'Player',host=params.get('host')==='true';
 const [room,setRoom]=useState<Room|null>(null),[busy,setBusy]=useState(false),[paused,setPaused]=useState(false),[error,setError]=useState('');const lock=useRef(false);const players=useGameRoster(room?.id||'');const avatars=useRoomAvatarUrls(room?.id||'',players);const s=room?.red_black_state;
 const sync=useRoomSync(code,async r=>{if(!r.game_started){window.location.replace(`/${host?'host':'room'}/${code}?name=${encodeURIComponent(name)}&playerId=${encodeURIComponent(id)}`);return;}setRoom(r);});
 const context=submissionContext(room,'red_or_black',s);
 const submission=useSubmission(context,sync.reconnect,setError);
 const backgroundLock=useRef(false);
 async function act(cmd:string,pid=id,body='',background=false){
   if(!room||!s)return;
   if(cmd==='answer'||cmd==='pick'){await submission.send({cmd,pid,body:body});return;}
   const guard=background?backgroundLock:lock;
   if(guard.current)return;guard.current=true;if(!background){setBusy(true);setError('');}
   try{const {error}=await supabase.rpc('red_black_action',{rid:room.id,cmd,pid,body,revision:s.rev});if(error)throw error;}
   catch(e){setError(e instanceof Error?e.message:String((e as {message?:string})?.message||e));}
   finally{guard.current=false;if(!background)setBusy(false);sync.reconnect();}
 }
 useConcurrentBots(context,room,Boolean(host&&room?.is_test_room&&!paused&&s&&['answer','pick'].includes(s.phase)&&!room.trophy_phase),pid=>{if(!s?.roster.includes(pid))return null;if(s.phase==='answer'&&!s.submitted.includes(pid))return {cmd:'answer',pid,body:(Math.random()<.5?room?.option_one:room?.option_two)||''};if(s.phase==='pick'&&!s.picked.includes(pid))return {cmd:'pick',pid,body:Math.random()<.5?'red':'black'};return null;},sync.reconnect,setError);
 useEffect(()=>{
   if(!host||!room||!s||room.trophy_phase||s.phase!=='spin'||!s.spinAt)return;
   let cancelled=false;let timer:number;
   const run=async()=>{
     await act('finish_spin',id,'',true);
     if(!cancelled)timer=window.setTimeout(run,300);
   };
   timer=window.setTimeout(run,Math.max(0,s.spinAt+4500-Date.now()));
   return()=>{cancelled=true;window.clearTimeout(timer);};
 },[host,room?.id,room?.trophy_phase,s?.session,s?.phase,s?.spinAt,s?.rev,id]);
 useEffect(()=>{if(!host||!s||!room||room.trophy_phase)return;let cmd='',pid=id,delay=800;if(room.is_test_room&&!paused&&s.phase==='ready'&&room.test_bot_ids?.includes(s.dealer)){pid=s.dealer;cmd='spin';delay=room.test_config?.speed==='slow'?5000:room.test_config?.speed==='instant'?250:1000;}if(!cmd)return;let cancelled=false;let timer:number;const run=async()=>{await act(cmd,pid,'',true);if(!cancelled)timer=window.setTimeout(run,1500);};timer=window.setTimeout(run,delay);return()=>{cancelled=true;window.clearTimeout(timer);};},[s?.rev,host,paused,room?.id,room?.trophy_phase]);
 if(!room||!s)return <main className="p-8 text-center"><ConnectionStatus {...sync}/><p>Connecting...</p></main>;
 const who=(p:string)=>players.find(x=>x.id===p)?.name||'Player';const key=`${s.session}:${room.current_round}`;const color=s.pocket===undefined?undefined:pocketColor(pockets[s.pocket]);const btn='rounded-2xl bg-amber-500 p-3 text-xl font-black text-slate-950 disabled:opacity-50';
 return <main className="flex h-dvh flex-col items-center overflow-hidden bg-emerald-100 px-3 pt-16 pb-3 text-slate-900 dark:bg-emerald-950 dark:text-white"><GamePolishStyles/><style>{`@keyframes rbFloat{50%{transform:translateY(-7px) rotate(5deg)}}.rb-float{animation:rbFloat 2s ease-in-out infinite}@keyframes rbThrow{0%,100%{transform:none}35%{transform:translate(-18px,-12px) rotate(-25deg)}65%{transform:translate(4px,3px) rotate(8deg)}}.rb-throw{animation:rbThrow .5s ease-out 1,rbFloat 2s ease-in-out .5s infinite}@keyframes rbWave{10%{transform:translateY(-4px)}20%,100%{transform:none}}.rb-wave{animation:rbWave 2s infinite}@keyframes rbPop{from{opacity:0;transform:scale(.92) translateY(8px)}to{opacity:1;transform:none}}.rb-pop{animation:rbPop .35s ease-out both}@media(prefers-reduced-motion:reduce){.rb-float,.rb-throw,.rb-wave,.rb-pop{animation:none}}`}</style><HostMenu roomId={room.id} game="red_or_black" isHost={host}/><p className="mb-2 font-bold">Round {room.current_round} / {s.total}</p>{host&&room.is_test_room&&<button className="mb-2 rounded-lg bg-amber-200 px-3 py-1 font-bold text-slate-900" onClick={()=>setPaused(!paused)}>{paused?'Resume bots':'Pause bots'}</button>}<section className="flex min-h-0 w-full max-w-2xl flex-1 flex-col rounded-3xl bg-white/80 p-3 text-center shadow-xl dark:bg-slate-900"><ConnectionStatus {...sync}/>{room.trophy_phase?<div className="overflow-y-auto"><TrophyStack trophies={room.game_trophies||[]} players={players} avatarUrls={avatars} isHost={host} busy={busy} onReturn={()=>void act('end')}/></div>:<><h1 className="flex justify-center gap-2 font-black text-amber-700 dark:text-amber-300"><Diamond/> RED OR BLACK <Spade/></h1><h2 key={key} className="uncovered-question-enter my-2 text-xl font-black">{room.current_question}</h2><div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden"><div className="flex min-h-full flex-col justify-center gap-3">{s.phase==='answer'?((s.submitted.includes(id)||submission.saved!==null)?<Waiting message="Waiting for answers..." answered={s.submitted.length} total={s.roster.length}/>:<><p className="font-bold text-emerald-700 dark:text-emerald-300">Lock in your secret</p>{[room.option_one,room.option_two].map((o,i)=><button key={i} disabled={submission.pending!==null} onClick={()=>void act('answer',id,o||'')} className={`min-h-24 flex-1 rounded-2xl p-4 text-2xl font-black text-white ${i?'bg-violet-600':'bg-emerald-600'}`}>{submission.pending===o?'Saving…':o}</button>)}</>):s.phase==='results'?<><ResultCelebration roundKey={key} uncovered={s.revealed.length>0}/><div className="rb-pop relative isolate rounded-2xl p-4 text-white" style={{backgroundColor:color?fills[color]:'#064e3b'}}>{color==='green'&&<CelebrationBurst kind="confetti" triggerKey={key}/>}<p className="text-3xl font-black">{pockets[s.pocket??0]} — {color?.toUpperCase()}!</p><p className="font-bold">{color==='green'?'Everyone is Uncovered!':s.revealed.length===0?'Everyone is safe!':`${s.revealed.length} secrets Uncovered!`}</p></div><div className={`grid gap-2 ${s.revealed.length===1?'grid-cols-1':'grid-cols-2'}`}>{s.revealed.map(r=><div key={r.playerId} className="rb-pop min-w-0"><div className="mx-auto h-16 w-28"><Ghost peek/></div><div className="relative rounded-2xl border-2 border-amber-400 bg-white p-3 pt-5 shadow dark:bg-slate-800"><span className="absolute -top-2 left-[15%] h-4 w-6 rounded-full border-2 border-violet-400 bg-white"/><span className="absolute -top-2 right-[15%] h-4 w-6 rounded-full border-2 border-violet-400 bg-white"/><PlayerAvatar name={who(r.playerId)} src={avatars[r.playerId]} size="sm"/><p className="break-words font-black">{who(r.playerId)}</p><p className="break-words text-lg font-black text-rose-600 dark:text-rose-300">{r.answer}</p></div></div>)}</div><div className="rounded-xl bg-emerald-100 p-3 dark:bg-emerald-950"><p className="font-bold"><Lock className="inline h-4 w-4"/> {s.safe.length} secrets protected</p><div className="flex flex-wrap justify-center gap-3">{s.safe.map(p=><div key={p} className="flex flex-col items-center text-xs"><PlayerAvatar name={who(p)} src={avatars[p]} size="sm"/>{who(p)}</div>)}</div></div></>:<><div className="rounded-2xl bg-emerald-900 p-2 text-white"><div className="flex items-center justify-center gap-2 text-sm font-bold text-amber-200"><PlayerAvatar name={who(s.dealer)} src={avatars[s.dealer]} size="sm"/>Dealer: {who(s.dealer)}</div><Roulette key={key} pocket={s.pocket} spinAt={s.spinAt}/></div>{s.phase==='pick'?((s.picked.includes(id)||submission.saved!==null)?<Waiting message="Waiting for color picks..." answered={s.picked.length} total={s.roster.length}/>:<p className="font-black">Choose your color</p>):<p className="font-black">{s.phase==='spin'?'Round and round...':s.dealer===id?'Your turn to spin!':`Waiting for ${who(s.dealer)} to spin...`}</p>}</>}</div></div><footer className="shrink-0 space-y-2 pt-2">{s.phase==='pick'&&!s.picked.includes(id)&&submission.saved===null&&<div className="grid grid-cols-2 gap-2">{(['red','black'] as const).map(c=><button key={c} disabled={submission.pending!==null} onClick={()=>void act('pick',id,c)} className="rounded-2xl p-4 text-xl font-black uppercase text-white" style={{backgroundColor:fills[c]}}>{submission.pending===c?'Saving…':c}</button>)}</div>}{s.phase==='ready'&&s.dealer===id&&<button className={`${btn} w-full`} disabled={busy} onClick={()=>void act('spin')}>Spin the Wheel</button>}{host&&s.phase==='results'&&<button className={`${btn} w-full`} disabled={busy} onClick={()=>void act('next')}>{room.current_round>=s.total?'Finish Game':'Next Question'}</button>}{host&&['answer','pick','ready'].includes(s.phase)&&<button className="rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold dark:bg-slate-700" disabled={busy} onClick={()=>void act('skip')}>Remove departed players</button>}</footer></>}{submission.pending!==null&&<p role="status" className="text-xs font-bold opacity-70">Saving your submission…</p>}{error&&<p className="text-red-500">{error}</p>}<p className="text-xs opacity-60">Playing as {name}</p></section></main>;
}
