"use client";
import {useEffect,useRef,useState,useId} from 'react';
import {useParams,useSearchParams} from 'next/navigation';
import {Flame,Forward,Ticket,MessageCircle,PenLine,Check,Timer} from 'lucide-react';
import {useRoomSync} from '@/lib/use-room-sync';
import {useGameRoster} from '@/lib/use-game-roster';
import {useRoomAvatarUrls} from '@/lib/use-room-avatar-urls';
import {passAction,type PassThatState} from '@/lib/pass-that';
import type {Room} from '@/lib/types';
import HostMenu from '@/components/HostMenu';
import ConnectionStatus from '@/components/ConnectionStatus';
import PlayerAvatar from '@/components/PlayerAvatar';
import TrophyStack from '@/components/TrophyStack';
import CelebrationBurst from '@/components/CelebrationBurst';
import {GamePolishStyles,VoteProgress} from '@/components/GamePolish';

const primary='flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-violet-600 px-3 py-3 text-lg font-black text-white shadow-lg transition active:scale-[.98] disabled:opacity-50';
const secondary='rounded-xl border border-slate-300 bg-white/80 px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 disabled:opacity-50';
const palette=['#2563eb','#7c3aed','#db2777','#059669','#d97706','#0891b2'];
const DECISION_MS=10000;
const SETUP_PER_MS=45000;
// Three quick beats, followed by a short GO! hold before the host advances.
const ROUND_BEAT_MS=650;
const ROUND_GO_HOLD_MS=850;
const ROUND_TRANSITION_MS=ROUND_BEAT_MS*3+ROUND_GO_HOLD_MS;
const ROUND_LABELS=['3','2','1','GO!'] as const;
const fmt=(n:number)=>Math.max(0,Math.ceil(n/1000));
const contextKey=(s:PassThatState,round:number)=>`${s.session}:${round}:${s.phase}:${s.turn}`;
type GhostProps={hot?:boolean;peek?:boolean;drop?:boolean};
function GhostArt({hot=false,peek=false,drop=false}:GhostProps){
  return <>
    <path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5" strokeLinejoin="round"/>
    <ellipse cx="65" cy="59" rx="7" ry={hot?13:10} fill="#4c1d95"/><ellipse cx="105" cy="59" rx="7" ry={hot?13:10} fill="#4c1d95"/>
    {!peek&&(hot?<><ellipse cx="85" cy="85" rx="9" ry="12" fill="#4c1d95"/><path d="M144 40Q165 63 144 69Q131 63 144 40" fill="#38bdf8" className="pt-sweat"/></>:<path d="M70 77Q85 84 100 77Q85 105 70 77Z" fill="#4c1d95"/>)}
    {!peek&&<g className={drop?"pt-drop-card":undefined}><rect x="43" y="105" width="84" height="42" rx="9" fill={hot?'#fb923c':'#fef3c7'} stroke={hot?'#dc2626':'#d97706'} strokeWidth="3"/><path d="M59 119h52M59 131h38" stroke={hot?'#9a3412':'#b45309'} strokeWidth="4" strokeLinecap="round"/><ellipse cx="43" cy="120" rx="11" ry="7" fill="white" stroke="#a78bfa" strokeWidth="3"/><ellipse cx="127" cy="120" rx="11" ry="7" fill="white" stroke="#a78bfa" strokeWidth="3"/></g>}
  </>;
}
function Ghost(props:GhostProps){
  return <svg aria-hidden="true" viewBox={props.peek?'0 0 180 78':'0 0 180 180'} className="h-full w-full overflow-visible"><GhostArt {...props}/></svg>;
}
function Circle({s,who,avatars,me}:{s:PassThatState;who:(p:string)=>string;avatars:Record<string,string>;me:string}){
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const n=s.roster.length;
  const active=Math.max(0,s.roster.indexOf(s.active||''));
  // A rotating close-up of the clockwise circle: previous, current, next.

  const offset=(i:number)=>{const d=(i-active+n)%n;return d>n/2?d-n:d;};
  return <div className="mx-auto flex min-h-[150px] w-full max-w-lg flex-1 flex-col items-center justify-center gap-1" role="group" aria-label="Clockwise player order">
    <svg viewBox="0 0 340 184" className="block min-h-[100px] w-full flex-1 max-h-[240px]" role="img" aria-label={`Current player ${who(s.active||'')}; next ${who(s.roster[(active+1)%n]||'')}`}>
      <path d="M-25 153 Q170 -53 365 153" fill="none" stroke="#a78bfa" strokeWidth="3" strokeDasharray="6 7" opacity=".75"/>
      <path d="M84 47l10 -1 -4 9M246 47l10 5 -9 5" fill="none" stroke="#a78bfa" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      {s.roster.map((p,i)=>{const d=offset(i),current=d===0,passCount=s.trail.filter(v=>v===p).length,start=s.starter===p,tickets=s.tickets[p]??0;
        const x=170+Math.max(-2,Math.min(2,d))*116,y=current?50:91;
        const r=current?34:25;
        return <g key={p} className="pt-seat" style={{transform:`translate(${x}px,${y}px)`,opacity:Math.abs(d)<=1?1:0,pointerEvents:'none'}}>
          <title>{who(p)}{p===me?' (you)':''}: {tickets} passes{start?', starting player':''}</title>
          {current&&<circle r={r+8} fill="#fbbf24" opacity=".45" className="pt-ring"/>}
          <circle r={r+3} fill={current?'#fbbf24':start?'#34d399':'#c4b5fd'}/><circle r={r} fill={palette[i%palette.length]}/>
          <defs><clipPath id={`${uid}-${i}`}><circle r={r}/></clipPath></defs>
          {avatars[p]?<image href={avatars[p]} x={-r} y={-r} width={r*2} height={r*2} clipPath={`url(#${uid}-${i})`} preserveAspectRatio="xMidYMid slice"/>:<text y={current?10:8} textAnchor="middle" fontSize={current?30:23} fontWeight="900" fill="white">{who(p).slice(0,1).toUpperCase()}</text>}
          {start&&<path d={`M-7 ${-r-13}h14l-7 10Z`} fill="#34d399" stroke="#065f46"/>}
          {passCount>0&&<g><circle cx={r} cy={-r} r="10" fill="#ea580c"/><text x={r} y={-r+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="white">{passCount}</text></g>}
          <text y={r+15} textAnchor="middle" fontSize={current?14:12} fontWeight="900" fill="currentColor">{who(p).length>11?who(p).slice(0,10)+'…':who(p)}</text>
          {[0,1,2].map(t=><rect key={t} x={-16+t*12} y={r+21} width="9" height="6" rx="2" fill={t<tickets?'#fbbf24':'#94a3b8'} opacity={t<tickets?1:.45}/>)}
        </g>;
      })}
      {/* Native SVG only: iOS Safari can misplace transformed foreignObject HTML. */}
      <g transform="translate(140 118) scale(.333333)" aria-hidden="true" pointerEvents="none">
        <g key={`${s.session}:${s.heat}:${s.active}`} className="pt-arrive pt-svg-ghost"><g className="pt-float pt-svg-ghost"><GhostArt hot={s.heat>=3}/></g></g>
      </g>
      <text x="104" y="157" textAnchor="end" fontSize="11" fontWeight="900" fill="currentColor">PREVIOUS</text><text x="236" y="157" fontSize="11" fontWeight="900" fill="currentColor">NEXT</text>
    </svg>
    
  </div>;
}
function Tickets({count,earned,spentKey}:{count:number;earned:boolean;spentKey:string}){
  return <div className="flex shrink-0 items-center justify-center gap-2"><span className="text-xs font-black uppercase tracking-wide">Your passes</span>{[0,1,2].map(i=><span key={`${i}:${i===count?spentKey:''}`} className={`rounded-lg border px-2 py-1 ${i<count?'border-amber-400 bg-amber-200 text-amber-900 dark:bg-amber-500 dark:text-amber-950':'pt-ticket-spent border-slate-300 bg-slate-100 text-slate-400 dark:border-slate-600 dark:bg-slate-800'}`}><Ticket size={19}/></span>)}{earned&&<span className="pt-reward text-sm font-black text-emerald-600 dark:text-emerald-300">+1!</span>}</div>;
}
function Waiting({message,hot=false}:{message:string;hot?:boolean}){return <div className="flex flex-col items-center gap-2 py-1"><div className="pt-float h-20 w-20"><Ghost hot={hot}/></div><p className="font-black" role="status" aria-label={message}>{message.split('').map((c,i)=><span aria-hidden="true" key={i} className="pt-wave inline-block" style={{animationDelay:`${i*45}ms`}}>{c===' '?'\u00a0':c}</span>)}</p></div>}
function Countdown({deadline,phase,per,now}:{deadline:number|null;phase:string;per:number;now:number}){if(deadline===null||(phase!=='setup'&&phase!=='decision'))return null;const duration=phase==='setup'?SETUP_PER_MS*per:DECISION_MS;const left=Math.min(duration,Math.max(0,deadline-now));return <div className="shrink-0"><div className="mb-1 flex justify-between text-xs font-black"><span className="flex items-center gap-1"><Timer size={14}/>{phase==='setup'?'Writing questions':'Decide'}</span><span className={left<=5000?'text-rose-600 dark:text-rose-300':''}>{fmt(left)}s</span></div><div className="h-2 overflow-hidden rounded-full bg-violet-100 dark:bg-slate-700"><div className={`h-full rounded-full transition-[width] duration-200 ${left<=5000?'bg-rose-500':'bg-gradient-to-r from-fuchsia-500 to-orange-400'}`} style={{width:`${Math.min(100,left/duration*100)}%`}}/></div></div>}
const questions=['What is your most embarrassing habit?','What is the pettiest thing you have done?','What is your worst first date story?','What is your most irrational fear?'];
function botDelay(speed:string,phase:string){
  const delay=speed==='instant'?250:speed==='simultaneous'?2000:speed==='slow'?(phase==='decision'?5000+Math.random()*2000:5000+Math.random()*5000):800+Math.random()*2200;
  // Even instant bots leave enough time for the seat slide and lap popup.
  return phase==='decision'?Math.max(1300,delay):phase==='answer'?Math.max(900,delay):delay;
}
export default function PassThatPage(){
  const {code}=useParams<{code:string}>(),params=useSearchParams();const id=params.get('playerId')||'',name=params.get('name')||'Player',host=params.get('host')==='true';
  const [room,setRoom]=useState<Room|null>(null),[draft,setDraft]=useState(''),[error,setError]=useState(''),[paused,setPaused]=useState(false),[clock,setClock]=useState<{key:string;deadline:number;now:number}|null>(null),[pending,setPending]=useState(''),[saved,setSaved]=useState<{key:string;count?:number;done?:boolean}|null>(null);
  const s=room?.pass_that_state,round=room?.current_round??0,key=s?contextKey(s,round):'';
  const timedDeadline=s&&(s.phase==='setup'||s.phase==='decision')?s.deadline:null;
  const players=useGameRoster(room?.id||''),avatars=useRoomAvatarUrls(room?.id||'',players);
  const sync=useRoomSync(code,async r=>{if(!r.game_started||r.selected_game!=='pass_that'){window.location.replace(`/${host?'host':'room'}/${code}?name=${encodeURIComponent(name)}&playerId=${encodeURIComponent(id)}`);return;}setRoom(r);},2500);
  const latest=useRef({room,s,round,key,paused,refresh:sync.reconnect});latest.current={room,s,round,key,paused,refresh:sync.reconnect};
  const bodyRef=useRef<HTMLDivElement>(null);
  const lapRound=s?`${s.session}:${round}`:'';
  const lap=s?Math.floor(s.heat/Math.max(1,s.roster.length))+1:1;
  const lastLap=useRef<{round:string;lap:number}|null>(null);
  const [lapPopup,setLapPopup]=useState<{round:string;lap:number}|null>(null);
  useEffect(()=>{
    if(!lapRound)return;
    const previous=lastLap.current;
    lastLap.current={round:lapRound,lap};
    if(!previous||previous.round!==lapRound){setLapPopup(null);return;}
    if(lap>previous.lap&&s?.phase==='decision')setLapPopup({round:lapRound,lap});
  },[lapRound,lap,s?.phase]);
  useEffect(()=>{
    if(!lapPopup)return;
    const timer=window.setTimeout(()=>setLapPopup(null),1100);
    return()=>window.clearTimeout(timer);
  },[lapPopup]);

  useEffect(()=>{if(s?.phase==='decision'||s?.phase==='answer'||s?.phase==='results')bodyRef.current?.scrollTo({top:0,behavior:'auto'});},[key]);
  const locks=useRef(new Set<string>());const questionRetry=useRef<{key:string;body:string;count:number}|null>(null);
  useEffect(()=>{setDraft('');setError('');questionRetry.current=null;},[key]);
  // Do not render the previous turn's clock on a newly received deadline.
  useEffect(()=>{if(timedDeadline===null)return;const tick=()=>setClock({key,deadline:timedDeadline,now:Date.now()});tick();const t=window.setInterval(tick,100);return()=>window.clearInterval(t);},[key,timedDeadline]);
  const now=clock?.key===key&&clock.deadline===timedDeadline?clock.now:Date.now();
  const count=Math.max(s?.counts[id]??0,saved?.key===key?saved.count??0:0);
  const submitted=Boolean(s?.submitted.includes(id)||(saved?.key===key&&saved.done));
  async function act(cmd:string,body='',slot?:number){
    if(!room||!s||locks.current.has(key))return;
    locks.current.add(key);setPending(key);setError('');
    try{
      let expected=slot;
      if(cmd==='question'&&slot!==undefined){const retry=questionRetry.current;if(retry?.key===key&&retry.body===body)expected=retry.count;questionRetry.current={key,body,count:expected??slot};}
      const receipt=await passAction(room.id,s,round,cmd,id,body,expected);
      if(latest.current.key===key){
        if(cmd==='question'){questionRetry.current=null;setSaved({key,count:receipt.count??(count+1)});setDraft('');}
        else if(cmd==='answer'){setSaved({key,done:true});setDraft('');}
        else if(cmd==='pass'||cmd==='accept'){setSaved({key,done:true});}
      }
    }catch(e){if(latest.current.key===key)setError(e instanceof Error?e.message:'Action failed. Try again.');}
    finally{locks.current.delete(key);setPending(p=>p===key?'':p);latest.current.refresh();}
  }
  // Keep the results phase for server-side statistics, but use it as a short
  // local countdown instead of an Uncovered screen. Only the host advances.
  // The key is stable across duplicate room snapshots and changes every round.
  const transitionKey=s?.phase==='results'&&!room?.trophy_phase?key:'';
  const [transition,setTransition]=useState<{key:string;step:number;retrying:boolean}|null>(null);
  useEffect(()=>{
    if(!transitionKey)return;
    let stopped=false,retryTimer:number|undefined;
    setTransition({key:transitionKey,step:0,retrying:false});
    const steps=[1,2,3].map(step=>window.setTimeout(()=>{
      if(!stopped)setTransition({key:transitionKey,step,retrying:false});
    },step*ROUND_BEAT_MS));
    async function advance(){
      const cur=latest.current;
      if(stopped||cur.key!==transitionKey||!cur.room||!cur.s||cur.room.trophy_phase||cur.s.phase!=='results')return;
      try{
        await passAction(cur.room.id,cur.s,cur.round,'next');
      }catch{
        // A stale or failed request cannot advance a different round: the RPC
        // validates session, round, phase and turn under its room row lock.
        if(!stopped&&latest.current.key===transitionKey&&!latest.current.room?.trophy_phase){
          setTransition({key:transitionKey,step:3,retrying:true});
          retryTimer=window.setTimeout(advance,1000);
        }
      }finally{latest.current.refresh();}
    }
    const advanceTimer=host?window.setTimeout(advance,ROUND_TRANSITION_MS):undefined;
    return()=>{stopped=true;steps.forEach(t=>window.clearTimeout(t));window.clearTimeout(advanceTimer);window.clearTimeout(retryTimer);};
  },[transitionKey,host]);
  const transitionStep=transition&&transition.key===transitionKey?transition.step:0;
  // The host drives deadline transitions, independently of local input and bots.
  useEffect(()=>{
    if(!host||!s||timedDeadline===null||room?.trophy_phase)return;
    let stopped=false,timer:number;const deadline=timedDeadline;
    async function tick(){const cur=latest.current;if(stopped||cur.key!==key||!cur.room||!cur.s)return;try{await passAction(cur.room.id,cur.s,cur.round,'tick');}catch{/* A concurrent transition may already have completed. */}finally{cur.refresh();if(!stopped)timer=window.setTimeout(tick,700);}}
    timer=window.setTimeout(tick,Math.max(50,deadline-Date.now()+80));return()=>{stopped=true;window.clearTimeout(timer);};
  },[host,key,timedDeadline,room?.trophy_phase]);
  // Test bots submit independently, with stable per-slot/turn keys. No shared
  // revision check or player busy lock. Retries reuse the same question text.
  useEffect(()=>{
    if(!host||!room?.is_test_room||paused||room.trophy_phase||!s||s.phase==='results')return;
    const timers=new Map<string,number>();const finished=new Set<string>();let stopped=false;
    function schedule(){const cur=latest.current;if(stopped||cur.key!==key||!cur.room||!cur.s||cur.paused)return;const state=cur.s;
      for(const pid of cur.room.test_bot_ids||[]){if(!state.roster.includes(pid))continue;let cmd='',body='',slot:number|undefined;
        if(state.phase==='setup'&&(state.counts[pid]??0)<state.per){cmd='question';slot=state.counts[pid]??0;body=questions[(slot+state.roster.indexOf(pid))%questions.length];}
        else if(state.phase==='decision'&&state.active===pid){const behavior=cur.room.test_config?.passBehavior||'random';const wants=behavior==='pass'||(behavior==='heat'&&state.heat<3)||(behavior==='random'&&Math.random()<.45);cmd=wants&&(state.tickets[pid]??0)>0?'pass':'accept';}
        else if(state.phase==='answer'&&state.active===pid&&!state.submitted.includes(pid)){cmd='answer';}
        if(!cmd)continue;const job=`${pid}:${slot??state.turn}`;if(timers.has(job)||finished.has(job))continue;
        const run=async()=>{const current=latest.current;if(stopped||current.key!==key||!current.room||!current.s)return;try{await passAction(current.room.id,current.s,current.round,cmd,pid,body,slot);finished.add(job);}catch{/* Retry the same slot after refresh if still eligible. */}finally{timers.delete(job);current.refresh();}};
        timers.set(job,window.setTimeout(run,botDelay(cur.room.test_config?.speed||'random',state.phase)));
      }
    }
    schedule();const interval=window.setInterval(schedule,250);return()=>{stopped=true;window.clearInterval(interval);for(const timer of timers.values())window.clearTimeout(timer);};
  },[host,key,paused,room?.is_test_room,room?.trophy_phase]);
  if(!room||!s)return <main className="p-8 text-center"><ConnectionStatus {...sync}/><p>Connecting...</p></main>;
  const who=(p:string)=>players.find(x=>x.id===p)?.name||'Player';const mine=s.active===id,hot=s.heat>=3,passes=s.tickets[id]??0,doneSetup=count>=s.per,busy=pending===key||(saved?.key===key&&saved.done===true),expired=timedDeadline!==null&&now>=timedDeadline;
  const roundKey=`${s.session}:${round}`,canWrite=s.phase==='setup'&&!doneSetup,canConfirm=s.phase==='answer'&&mine&&!submitted;
  const input=<textarea value={draft} onChange={e=>setDraft(e.target.value)} disabled={busy||expired} maxLength={300} placeholder="Write a question for the group…" className="min-h-28 w-full flex-1 resize-none rounded-2xl border-2 border-fuchsia-300 bg-white p-3 text-lg outline-none focus:ring-2 focus:ring-fuchsia-400 dark:border-fuchsia-700 dark:bg-slate-800"/>;
  return <main className="flex h-dvh flex-col items-center overflow-hidden bg-gradient-to-br from-orange-100 via-pink-100 to-violet-200 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-16 sm:px-3 text-slate-900 dark:from-slate-950 dark:via-fuchsia-950 dark:to-violet-950 dark:text-white">
    <GamePolishStyles/><style>{`@keyframes ptFloat{50%{transform:translateY(-5px) rotate(5deg)}}.pt-float{animation:ptFloat 2s ease-in-out infinite}@keyframes ptWave{10%{transform:translateY(-4px)}20%,100%{transform:none}}.pt-wave{animation:ptWave 2s infinite}@keyframes ptRing{50%{opacity:.15}}.pt-ring{animation:ptRing 1s ease-in-out infinite}@keyframes ptFire{0%,100%{transform:scale(.9) rotate(-5deg);opacity:.8}50%{transform:scale(1.12) rotate(5deg);opacity:1}}.pt-fire{animation:ptFire .8s ease-in-out infinite}@keyframes ptHeat{50%{box-shadow:0 0 20px #f9731666}}.pt-hot{animation:ptHeat 1s ease-in-out infinite}@keyframes ptSweat{0%{transform:translateY(-3px);opacity:0}40%{opacity:1}100%{transform:translateY(13px);opacity:0}}.pt-sweat{animation:ptSweat 1.1s infinite}@keyframes ptPop{from{opacity:0;transform:translateY(8px) scale(.92)}to{opacity:1;transform:none}}.pt-pop{animation:ptPop .4s ease-out both}@keyframes ptTicket{0%{transform:rotate(-8deg) scale(1.15);opacity:1;clip-path:inset(0)}45%{transform:rotate(9deg) scale(.85);clip-path:polygon(0 0,100% 0,100% 42%,52% 45%,48% 60%,0 58%)}100%{transform:none;opacity:.7;clip-path:inset(0)}}.pt-ticket-spent{animation:ptTicket .45s ease-out}@keyframes ptReward{from{transform:translateY(12px) scale(.6);opacity:0}to{transform:none;opacity:1}}.pt-reward{animation:ptReward .5s ease-out both}@keyframes ptDropCard{0%{transform:none;opacity:1}20%{transform:translateY(-4px) rotate(-7deg)}100%{transform:translateY(50px) rotate(22deg);opacity:0}}.pt-drop-card{transform-box:fill-box;transform-origin:center;animation:ptDropCard .7s ease-in both}@keyframes ptArrive{from{transform:translateX(-30px) rotate(-12deg);opacity:.4}to{transform:none;opacity:1}}.pt-arrive{animation:ptArrive .7s ease-out both}.pt-svg-ghost{transform-box:fill-box;transform-origin:center}.pt-seat{transition:transform .7s cubic-bezier(.2,.8,.2,1),opacity .4s ease}.pt-question{max-height:24dvh;overflow-y:auto;overscroll-behavior:contain}@media(prefers-reduced-motion:reduce){.pt-arrive,.pt-drop-card{animation:none!important}.pt-seat{transition:none!important}.pt-float,.pt-wave,.pt-ring,.pt-fire,.pt-hot,.pt-sweat,.pt-pop,.pt-ticket-spent,.pt-reward{animation:none!important}.pt-orbit{transition:none!important}}`}</style>
    <style>{`@keyframes ptRoundBeat{0%{opacity:0;transform:scale(.65)}32%{opacity:1;transform:scale(1.12)}65%,100%{opacity:1;transform:scale(1)}}.pt-round-beat{animation:ptRoundBeat .48s cubic-bezier(.2,.8,.2,1) both}@media(prefers-reduced-motion:reduce){.pt-round-beat{animation:none!important}}`}</style>
    <style>{`@keyframes ptLapPopup{0%{opacity:0;transform:scale(.65)}18%{opacity:1;transform:scale(1.08)}30%,75%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.95)}}.pt-lap-popup{animation:ptLapPopup 1.1s ease-out both}@media(prefers-reduced-motion:reduce){.pt-lap-popup{animation:none}}`}</style>
    {lapPopup&&lapPopup.round===lapRound&&s.phase==='decision'&&!room.trophy_phase&&<div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center" role="status"><div key={`${lapPopup.round}:${lapPopup.lap}`} className="pt-lap-popup rounded-2xl border-2 border-orange-300 bg-gradient-to-r from-orange-500 to-fuchsia-600 px-6 py-3 text-3xl font-black uppercase tracking-wide text-white shadow-xl">Lap {lapPopup.lap}!</div></div>}
    <HostMenu roomId={room.id} game="pass_that" isHost={host}/><p className="mb-1 shrink-0 text-sm font-black">{s.phase==='setup'?'Question setup':`Question ${round} / ${s.total}`}</p>
    {host&&room.is_test_room&&<button type="button" className={`${secondary} mb-1 shrink-0`} onClick={()=>setPaused(v=>!v)}>{paused?'Resume bots':'Pause bots'}</button>}
    <section className="flex min-h-0 w-full max-w-2xl flex-1 flex-col gap-1.5 rounded-3xl bg-white/90 p-2 sm:p-3 text-center shadow-xl dark:bg-slate-900/95">
      <ConnectionStatus {...sync}/>
      {room.trophy_phase?<div className="min-h-0 flex-1 overflow-y-auto"><TrophyStack trophies={room.game_trophies||[]} players={players} avatarUrls={avatars} isHost={host} busy={busy} onReturn={()=>void act('end')}/></div>:<>
        <h1 className="flex shrink-0 items-center justify-center gap-2 text-xl font-black text-fuchsia-700 dark:text-fuchsia-300"><Forward/>PASS THAT!</h1>
        <Tickets count={passes} earned={s.phase==='results'&&s.earned&&s.active===id} spentKey={`${s.session}:${passes}`}/>
        <Countdown deadline={timedDeadline} phase={s.phase} per={s.per} now={now}/>
        <div ref={bodyRef} key={`body:${roundKey}`} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"><div className={`flex min-h-full flex-col gap-2 ${s.phase==='decision'?'h-full justify-start':'justify-start'}`}>
          {s.phase==='setup'?<><div className="rounded-2xl bg-fuchsia-100 p-3 dark:bg-fuchsia-950"><PenLine className="mx-auto mb-1 text-fuchsia-600 dark:text-fuchsia-300"/><h2 className="text-xl font-black">{doneSetup?'Questions locked in!':`Write question ${Math.min(count+1,s.per)} / ${s.per}`}</h2><p className="text-sm font-semibold">Anyone could get your question, including you.</p></div>{doneSetup?<Waiting message="Waiting for questions..."/>:input}<VoteProgress answered={s.submitted.length} total={s.roster.length}/></>:<>
            {s.phase!=='results'&&<div key={`question:${roundKey}`} className={`pt-question pt-pop relative shrink-0 rounded-2xl border-2 p-3 ${hot?'pt-hot border-orange-400 bg-orange-100 dark:bg-orange-950':s.heat?'border-amber-300 bg-amber-50 dark:bg-amber-950':'border-violet-200 bg-violet-50 dark:border-violet-700 dark:bg-violet-950'}`}>
              {hot&&<div className="mb-1 flex items-center justify-center gap-2 text-sm font-black text-orange-700 dark:text-orange-300"><Flame className="pt-fire" fill="currentColor"/>ON FIRE!<Flame className="pt-fire" fill="currentColor"/></div>}
              <h2 className="break-words [overflow-wrap:anywhere] text-xl font-black leading-tight sm:text-2xl">{room.current_question}</h2>
              {hot&&<p className="mt-1 text-xs font-bold text-orange-700 dark:text-orange-300">Answer to earn a pass (up to 3).</p>}
            </div>}
            {s.phase==='decision'&&<Circle key={`circle:${roundKey}`} s={s} who={who} avatars={avatars} me={id}/>}
            {s.phase==='decision'&&<div className="flex shrink-0 flex-col items-center gap-1"><p className="text-lg font-black">{mine?(s.heat>=s.roster.length?'Back to you!':'Your turn!'):`${who(s.active||'')} is deciding...`}</p>{mine&&passes===0&&<span className="pt-pop -rotate-2 rounded-lg border-2 border-rose-500 px-3 py-1 text-sm font-black text-rose-600 dark:text-rose-300">NO PASSES LEFT</span>}</div>}
            {s.phase==='decision'&&expired&&<p role="status" className="shrink-0 text-sm font-black text-rose-600 dark:text-rose-300">Time&apos;s up! Opening the answer phase…</p>}
            {s.phase==='answer'&&s.decisionTimedOut&&<div className="pt-pop flex shrink-0 items-center justify-center gap-2 rounded-xl border border-orange-300 bg-orange-100 px-2 py-1 text-orange-950 dark:border-orange-700 dark:bg-orange-950 dark:text-orange-100" role="status"><div className="h-12 w-12 shrink-0 overflow-hidden"><Ghost hot drop/></div><div className="min-w-0 text-left"><p className="font-black uppercase tracking-wide">Time&apos;s up!</p><p className="text-xs font-bold">{mine?'Your turn to answer.':`${who(s.active||'')} has to answer now.`} No pass spent.</p></div></div>}
            {s.phase==='answer'&&<div className="flex flex-1 flex-col items-center justify-center gap-3 py-3">
              <div className="pt-float h-24 w-24"><Ghost hot={hot}/></div>
              <div className="flex items-center justify-center gap-2 rounded-2xl bg-violet-100 px-4 py-3 dark:bg-violet-950">
                <PlayerAvatar name={who(s.active||'')} src={avatars[s.active||'']} size="sm"/>
                <p className="text-lg font-black">{mine?'Your turn to answer':`${who(s.active||'')} is answering`}</p>
              </div>
              {mine&&!submitted?<p className="font-bold text-fuchsia-700 dark:text-fuchsia-300">Answer out loud, then tap Done.</p>:<p className="font-black" role="status" aria-label={mine?'Saving your answer confirmation...':'Waiting for their answer...'}>{(mine?'Saving...':'Waiting for their answer...').split('').map((c,i)=><span aria-hidden="true" key={i} className="pt-wave inline-block" style={{animationDelay:`${i*45}ms`}}>{c===' '?'\u00a0':c}</span>)}</p>}
            </div>}
            {s.phase==='results'&&<div className="flex flex-1 flex-col items-center justify-center gap-3 px-2 py-4">
              {s.earned&&<div className="pt-pop relative isolate shrink-0 rounded-xl bg-amber-200 px-3 py-2 text-sm font-black text-amber-950"><CelebrationBurst kind="stars" triggerKey={roundKey}/><span className="relative z-10 inline-flex items-center gap-2"><Ticket size={19}/> {who(s.active||'')} earned an extra pass!</span></div>}
              <div className="pt-float h-24 w-24 shrink-0"><Ghost/></div>
              <p className="text-sm font-black uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-300">{round>=s.total?'Trophies':'Next question'}</p>
              <div className="flex h-28 w-full shrink-0 items-center justify-center" role="status" aria-live="polite" aria-atomic="true">
                <span key={`${roundKey}:${transitionStep}`} className={`pt-round-beat select-none text-7xl font-black leading-none sm:text-8xl ${transitionStep===3?'text-emerald-600 dark:text-emerald-300':'text-fuchsia-600 dark:text-fuchsia-300'}`}>{ROUND_LABELS[transitionStep]}</span>
              </div>
              {transition&&transition.key===transitionKey&&transition.retrying&&<p className="text-xs font-bold opacity-70">Waiting for the next round…</p>}
            </div>}
          </>}
        </div></div>
        <footer className="shrink-0 space-y-2">
          {canWrite&&<button type="button" className={primary} disabled={busy||expired||!draft.trim()} onClick={()=>void act('question',draft,count)}>{busy?'Saving…':'Submit Question'}<Check/></button>}
          {canConfirm&&<button type="button" className={primary} disabled={busy} onClick={()=>void act('answer')}>{busy?'Saving…':'Done'}<Check/></button>}
          {s.phase==='decision'&&mine&&<div className="grid grid-cols-2 gap-2"><button type="button" className="flex flex-col items-center rounded-2xl bg-emerald-600 p-3 font-black text-white disabled:opacity-50" disabled={busy||expired} onClick={()=>void act('accept')}><MessageCircle/><span>ANSWER</span><span className="text-xs">{hot&&passes<3?'+1 pass':'Save your passes'}</span></button><button type="button" className="flex flex-col items-center rounded-2xl bg-orange-500 p-3 font-black text-white disabled:opacity-50" disabled={busy||expired||passes===0} onClick={()=>void act('pass')}><Forward/><span>PASS THAT!</span><span className="text-xs">{passes} left</span></button></div>}
        </footer>
      </>}
      {error&&<p role="alert" className="shrink-0 text-xs font-bold text-rose-600 dark:text-rose-300">{error}</p>}<p className="shrink-0 text-[10px] opacity-60">Playing as {name}</p>
    </section>
  </main>;
}
