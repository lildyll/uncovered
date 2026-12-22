"use client";

import { useEffect, useId, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { ArrowRight, Heart, HeartCrack, HeartHandshake, Handshake, Lock, PenLine, Shield, ShieldAlert, Timer } from 'lucide-react';
import { useRoomSync } from '@/lib/use-room-sync';
import { useGameRoster } from '@/lib/use-game-roster';
import { useRoomAvatarUrls } from '@/lib/use-room-avatar-urls';
import { trustAction, botChoice, type TrustFallState, type TrustOutcome } from '@/lib/trust-fall';
import type { Room } from '@/lib/types';
import HostMenu from '@/components/HostMenu';
import ConnectionStatus from '@/components/ConnectionStatus';
import PlayerAvatar from '@/components/PlayerAvatar';
import TrophyStack from '@/components/TrophyStack';
import CelebrationBurst from '@/components/CelebrationBurst';
import ResultCelebration from '@/components/ResultCelebration';
import { GamePolishStyles, VoteProgress } from '@/components/GamePolish';

const REVEAL_MS=4000;
const REVEAL_HOLD_MS=2000;
const questions=['What is your most embarrassing habit?','What is a small lie you have told a friend?','What is your worst first date story?','What is your most irrational fear?','What is a guilty pleasure you never admit?'];
const replies=['I once forgot someone’s name right after meeting them.','I pretended to know a song.','I still think about an awkward conversation from years ago.','I have definitely made up an excuse to stay home.'];
const labels={perfect:'PERFECT TRUST!',broken:'TRUST BROKEN!',mutual:'GROUP BETRAYAL!'};
const colors={perfect:'bg-emerald-600',broken:'bg-rose-600',mutual:'bg-rose-800'};
const primary='w-full rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 p-3 text-lg font-black text-white shadow-lg transition active:scale-[.98] disabled:opacity-50';
const secondary='rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-600 dark:text-slate-200 disabled:opacity-50';

function GhostArt({mood='happy',held='heart',cracked=false,heartScale=1,heartCracks=0,shattered=false}:{mood?:'happy'|'closed'|'sad'|'shocked';held?:'heart'|'shield'|'none';cracked?:boolean;heartScale?:number;heartCracks?:number;shattered?:boolean}){
  return <>
    <path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5" strokeLinejoin="round"/>
    {mood==='closed'?<path d="M58 59q7 8 14 0M98 59q7 8 14 0" fill="none" stroke="#4c1d95" strokeWidth="5" strokeLinecap="round"/>:<><ellipse cx="65" cy="59" rx="7" ry={mood==='shocked'?13:10} fill="#4c1d95"/><ellipse cx="105" cy="59" rx="7" ry={mood==='shocked'?13:10} fill="#4c1d95"/></>}
    {mood==='shocked'?<ellipse cx="85" cy="84" rx="8" ry="11" fill="#4c1d95"/>:mood==='sad'?<path d="M77 88q8-10 16 0" fill="none" stroke="#4c1d95" strokeWidth="4" strokeLinecap="round"/>:<path d="M70 77Q85 84 100 77Q85 105 70 77Z" fill="#4c1d95"/>}
    {held==='heart'&&<g transform={`translate(85 123) scale(${heartScale}) translate(-85 -123)`} strokeLinejoin="round">
      {shattered?<g fill="#fb7185" stroke="#be123c" strokeWidth="2.5"><path transform="translate(-7 3) rotate(-13 73 123)" d="M85 112C65 91 48 119 85 143L79 130L88 121Z"/><path transform="translate(8 5) rotate(15 99 123)" d="M85 112C105 91 122 119 85 143L79 130L88 121Z"/></g>:<><path d="M85 112C65 91 48 119 85 143C122 119 105 91 85 112Z" fill="#fb7185" stroke="#be123c" strokeWidth="3"/>{heartCracks>0&&<path d="M85 112L79 120L89 126L83 134L85 142" stroke="#881337" strokeWidth="2.8" fill="none"/>}{heartCracks>1&&<path d="M79 120L69 116M89 126L101 120" stroke="#881337" strokeWidth="2.3" fill="none"/>}{heartCracks>2&&<path d="M83 134L73 131M89 126L99 134" stroke="#881337" strokeWidth="2" fill="none"/>}</>}
    </g>}
    {held==='shield'&&<g><path d="M85 100L113 109V132Q113 148 85 158Q57 148 57 132V109Z" fill="#fda4af" stroke="#be123c" strokeWidth="4"/>{cracked&&<path d="M85 101L77 119L94 126L81 143L87 157" fill="none" stroke="#7f1d1d" strokeWidth="5"/>}</g>}
    <ellipse cx={held==='none'?30:60} cy={held==='none'?98:123} rx="10" ry="7" fill="white" stroke="#a78bfa" strokeWidth="3"/><ellipse cx={held==='none'?150:110} cy={held==='none'?98:123} rx="10" ry="7" fill="white" stroke="#a78bfa" strokeWidth="3"/>
  </>;
}
function Waiting({message,answered,total}:{message:string;answered:number;total:number}){
  return <div className="flex flex-1 flex-col items-center justify-center gap-3 py-2">
    <svg viewBox="0 0 200 200" className="tf-float h-28 w-28" aria-hidden="true"><g transform="translate(10 0)"><GhostArt/></g></svg>
    <p className="text-lg font-black" role="status" aria-label={message}>{message.split('').map((c,i)=><span aria-hidden="true" key={i} className="tf-wave inline-block" style={{animationDelay:`${i*45}ms`}}>{c===' '?'\u00a0':c}</span>)}</p>
    <VoteProgress answered={answered} total={total}/>
  </div>;
}
function HeartScene({outcome,onComplete,roster,choices,who,avatars}:{outcome:TrustOutcome;onComplete:()=>void;roster:string[];choices:TrustFallState['choices'];who:(p:string)=>string;avatars:Record<string,string>}){
  const [progress,setProgress]=useState(0);
  const clipPrefix=useId();
  const completeRef=useRef(onComplete);
  completeRef.current=onComplete;
  useEffect(()=>{
    let frame=0;
    const start=performance.now();
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=reduced?0:REVEAL_MS;
    function tick(now:number){
      const elapsed=Math.max(0,now-start);
      setProgress(duration===0?1:Math.min(1,elapsed/duration));
      if(elapsed<duration+REVEAL_HOLD_MS)frame=requestAnimationFrame(tick);
      else completeRef.current();
    }
    frame=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(frame);
  },[]);
  const clamp=(v:number)=>Math.max(0,Math.min(1,v));
  const n=roster.length, radius=137, avatarR=n>14?13:n>9?17:23;
  const nodes=roster.map((p,i)=>{
    const a=i*2*Math.PI/Math.max(1,n)-Math.PI/2;
    const start=.10+.54*i/Math.max(1,n-1);
    const flip=clamp((progress-start)/.085), shown=flip>=.5;
    const protect=choices[p]==='protect';
    const retreat=protect&&shown?clamp((progress-start-.043)/.14):0;
    const distance=radius+retreat*10;
    return {p,i,a,x:180+distance*Math.cos(a),y:180+distance*Math.sin(a),shown,protect,retreat,flip};
  });
  const breaks=nodes.filter(p=>p.shown&&p.protect).length;
  const final=progress>=.84, safe=outcome==='perfect', shattered=final&&outcome==='mutual';
  const beat=1+Math.sin(progress*Math.PI*8)*.035+(final&&safe?.10:0);
  const crackLevel=Math.min(3,breaks);
  const mood=final&&safe?'happy':breaks>=2?'shocked':breaks?'sad':'closed';
  return <div className="mx-auto w-full max-w-[360px] shrink-0 rounded-3xl bg-gradient-to-b from-sky-100 to-indigo-50 px-1 pb-2 dark:from-sky-950 dark:to-indigo-950">
    <svg viewBox="0 0 360 360" className="mx-auto block w-full max-h-[min(42dvh,360px)]" role="img" aria-label={final?labels[outcome]:'Revealing the group’s choices'}>
      <circle cx="180" cy="180" r="108" fill={final&&safe?'#34d399':'#60a5fa'} opacity=".09"/>
      <circle cx="180" cy="180" r="137" fill="none" stroke="#818cf8" strokeWidth="1.5" strokeDasharray="3 7" opacity=".4"/>
      <defs>{nodes.map(v=><clipPath key={v.p} id={`${clipPrefix}-${v.i}`}><circle r={avatarR-2}/></clipPath>)}</defs>
      {nodes.map(v=>{
        const color=v.shown?(v.protect?'#fb7185':'#34d399'):'#60a5fa';
        const endX=v.x-Math.cos(v.a)*(avatarR+3),endY=v.y-Math.sin(v.a)*(avatarR+3);
        const midX=180+(endX-180)*.62,midY=180+(endY-180)*.62;
        return <g key={v.p} stroke={color} strokeWidth={final&&safe?4:3} strokeLinecap="round" fill="none">
          {v.shown&&v.protect?<><path d={`M180 180L${midX} ${midY}`} opacity={1-v.retreat}/><path d={`M${midX+Math.cos(v.a)*12} ${midY+Math.sin(v.a)*12}L${endX} ${endY}`} opacity={1-v.retreat}/><path d={`M${midX-4} ${midY-4}l8 8m0 -8l-8 8`} opacity={1-v.retreat}/></>:<path d={`M180 180L${endX} ${endY}`} opacity={v.shown?.95:.5}/>}</g>;
      })}
      <g transform={`translate(180 ${172+Math.sin(progress*Math.PI*4)*2}) scale(.93) translate(-90 -90)`}>
        <GhostArt mood={mood} held="heart" heartScale={beat} heartCracks={crackLevel} shattered={shattered}/>
      </g>
      {nodes.map(v=>{
        const name=who(v.p),short=name.length>(n>14?5:n>9?7:11)?name.slice(0,n>14?4:n>9?6:10)+'…':name;
        const color=v.shown?(v.protect?'#f43f5e':'#10b981'):'#60a5fa';
        const squash=v.flip>0&&v.flip<1?Math.max(.14,Math.abs(1-2*v.flip)):1;
        return <g key={v.p} transform={`translate(${v.x} ${v.y})`}><title>{name}{v.shown?(v.protect?' — Protect':' — Trust'):''}</title>
          <g transform={`scale(${squash} 1)`}>
            <circle r={avatarR+3} fill={color} opacity=".22"/><circle r={avatarR} fill="#2563eb" stroke={color} strokeWidth="2.5"/>
            <text y={avatarR*.34} textAnchor="middle" fill="white" fontWeight="900" fontSize={avatarR*.9}>{name.trim().charAt(0).toUpperCase()||'?'}</text>
            {avatars[v.p]&&<image href={avatars[v.p]} x={-avatarR+2} y={-avatarR+2} width={(avatarR-2)*2} height={(avatarR-2)*2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipPrefix}-${v.i})`}/>}
            <g transform={`translate(${avatarR*.75} ${-avatarR*.75})`}>
              <circle r={9} fill={v.shown?(v.protect?'#be123c':'#047857'):'#475569'} stroke="white" strokeWidth="1.3"/>
              {v.shown?(v.protect?<path d="M0 -5L5 -3V1Q5 4 0 6Q-5 4 -5 1V-3Z" fill="white"/>:<path d="M0 -2C-5 -7 -9 0 0 5C9 0 5 -7 0 -2Z" fill="white"/>):<text y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="white">?</text>}
            </g>
          </g>
          <text y={avatarR+11} textAnchor="middle" fontSize={n>14?8:n>9?9:11} fontWeight="800" className="fill-slate-800 dark:fill-slate-100" stroke="none">{short}</text>
        </g>;
      })}
      {final&&safe&&<g fill="#fb7185"><path d="M108 104C98 92 87 108 108 123C129 108 118 92 108 104Z"/><path d="M252 105C242 93 231 109 252 124C273 109 262 93 252 105Z"/></g>}
    </svg>
    <p className={`min-h-7 text-lg font-black ${final?(safe?'text-emerald-700 dark:text-emerald-300':'text-rose-700 dark:text-rose-300'):'text-sky-700 dark:text-sky-300'}`}>{final?labels[outcome]:'Who will stay?'}</p>
  </div>;
}
function PeekGhost(){return <svg viewBox="0 0 180 78" aria-hidden="true" className="tf-pop mx-auto block h-14 w-full max-w-36"><path d="M30 78V65a60 60 0 0 1 120 0v13" fill="white" stroke="#a78bfa" strokeWidth="5"/><ellipse cx="65" cy="55" rx="7" ry="10" fill="#4c1d95"/><ellipse cx="105" cy="55" rx="7" ry="10" fill="#4c1d95"/></svg>}
function Streak({s,showResults}:{s:TrustFallState;showResults:boolean}){
  const streak=s.phase==='results'&&!showResults?s.previousStreak:s.streak;
  const broken=showResults&&s.phase==='results'&&s.previousStreak>0&&s.streak===0;
  return <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 rounded-xl bg-sky-50 px-2 py-1.5 text-xs font-black text-sky-800 dark:bg-sky-950 dark:text-sky-200">
    {Array.from({length:Math.min(5,Math.max(3,streak))},(_,i)=><Heart key={i} size={17} className={i<streak?'fill-rose-400 text-rose-500':'text-sky-300 dark:text-sky-800'}/>)}
    <span>{streak} trust streak</span>{broken&&<span className="tf-pop inline-flex items-center gap-1 text-rose-600 dark:text-rose-300"><HeartCrack size={16}/> Streak broken!</span>}
  </div>;
}
function delay(speed:string){return speed==='instant'?250:speed==='simultaneous'?2000:speed==='slow'?5000+Math.random()*5000:800+Math.random()*3000;}

export default function TrustFallPage(){
  const {code}=useParams<{code:string}>(),params=useSearchParams();
  const id=params.get('playerId')||'',name=params.get('name')||'Player',host=params.get('host')==='true';
  const [room,setRoom]=useState<Room|null>(null),[draft,setDraft]=useState(''),[error,setError]=useState(''),[paused,setPaused]=useState(false),[now,setNow]=useState(0);
  const [pending,setPending]=useState<{key:string;cmd:string}|null>(null),[saved,setSaved]=useState<{key:string;count?:number;done?:boolean;choice?:string}|null>(null);
  const s=room?.trust_fall_state,round=room?.current_round??0,key=s?`${s.session}:${round}:${s.phase}`:'',roundKey=s?`${s.session}:${round}`:'';
  const players=useGameRoster(room?.id||''),avatars=useRoomAvatarUrls(room?.id||'',players);
  const sync=useRoomSync(code,async r=>{if(!r.game_started||r.selected_game!=='trust_fall'){window.location.replace(`/${host?'host':'room'}/${code}?name=${encodeURIComponent(name)}&playerId=${encodeURIComponent(id)}`);return;}setRoom(r);});
  const latest=useRef({room,s,round,key,paused,refresh:sync.reconnect});latest.current={room,s,round,key,paused,refresh:sync.reconnect};
  const locks=useRef(new Set<string>()),retryQuestion=useRef<{key:string;body:string;count:number}|null>(null),bodyRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{setDraft('');setError('');retryQuestion.current=null;bodyRef.current?.scrollTo({top:0});},[key]);
  const deadline=s?.deadline??null;
  const [completedReveal,setCompletedReveal]=useState('');
  useEffect(()=>{const until=deadline;if(until===null)return;let timer:number;const tick=()=>{const t=Date.now();setNow(t);if(t>=until)window.clearInterval(timer);};timer=window.setInterval(tick,100);tick();return()=>window.clearInterval(timer);},[deadline]);
  const local=saved?.key===key?saved:null;
  const count=Math.max(s?.counts[id]??0,local?.count??0),done=Boolean(s?.submitted.includes(id)||local?.done),decided=Boolean(s?.decided.includes(id)||local?.choice);
  const busy=pending?.key===key;
  async function act(cmd:string,body='',slot?:number){
    if(!room||!s||locks.current.has(key))return;
    locks.current.add(key);setPending({key,cmd});setError('');
    try{
      let expected=slot;
      if(cmd==='question'&&slot!==undefined){const retry=retryQuestion.current;if(retry?.key===key&&retry.body===body)expected=retry.count;retryQuestion.current={key,body,count:expected??slot};}
      const receipt=await trustAction(room.id,s,round,cmd,id,body,expected);
      if(latest.current.key===key){
        if(cmd==='question'){retryQuestion.current=null;setSaved({key,count:receipt.count??count+1});setDraft('');}
        else if(cmd==='answer'){setSaved({key,done:true});setDraft('');}
        else if(cmd==='choose')setSaved(old=>({...((old?.key===key)?old:{key}),choice:body}));
      }
    }catch(e){if(latest.current.key===key)setError(e instanceof Error?e.message:'Action failed. Try again.');}
    finally{locks.current.delete(key);setPending(p=>p?.key===key?null:p);latest.current.refresh();}
  }
  // The host drives deadline transitions, separately from player submissions.
  useEffect(()=>{
    if(!host||!s||deadline===null||room?.trophy_phase)return;
    let stopped=false,timer:number;
    async function tick(){const cur=latest.current;if(stopped||cur.key!==key||!cur.room||!cur.s)return;try{await trustAction(cur.room.id,cur.s,cur.round,'tick');}catch{/* phase may already have changed */}finally{cur.refresh();if(!stopped)timer=window.setTimeout(tick,500);}}
    timer=window.setTimeout(tick,Math.max(50,deadline-Date.now()+80));return()=>{stopped=true;window.clearTimeout(timer);};
  },[host,key,deadline,room?.trophy_phase]);
  // Bots use the same authenticated RPC as players; each slot is independent.
  useEffect(()=>{
    if(!host||!room?.is_test_room||paused||room.trophy_phase||!s||s.phase==='results')return;
    const timers=new Map<string,number>(),finished=new Set<string>();let stopped=false;
    function schedule(){const cur=latest.current;if(stopped||cur.key!==key||!cur.room||!cur.s||cur.paused)return;const state=cur.s;
      const bots=cur.room.test_bot_ids||[];
      for(const pid of bots){if(!state.roster.includes(pid))continue;let cmd='',body='',slot:number|undefined;
        if(state.phase==='setup'&&(state.counts[pid]??0)<state.per){cmd='question';slot=state.counts[pid]??0;body=questions[(slot+state.roster.indexOf(pid))%questions.length];}
        else if(state.phase==='answer'&&!state.submitted.includes(pid)){cmd='answer';body=replies[(state.roster.indexOf(pid)+cur.round)%replies.length];}
        else if(state.phase==='decision'&&!state.decided.includes(pid)){cmd='choose';body=botChoice(cur.room.test_config?.trustBehavior||'random',bots.indexOf(pid));}
        if(!cmd)continue;const job=`${pid}:${slot??0}`;if(timers.has(job)||finished.has(job))continue;
        const run=async()=>{const current=latest.current;if(stopped||current.key!==key||!current.room||!current.s)return;try{await trustAction(current.room.id,current.s,current.round,cmd,pid,body,slot);finished.add(job);}catch{/* refresh and retry only while eligible */}finally{timers.delete(job);current.refresh();}};
        timers.set(job,window.setTimeout(run,delay(cur.room.test_config?.speed||'random')));
      }
    }
    schedule();const interval=window.setInterval(schedule,200);return()=>{stopped=true;window.clearInterval(interval);timers.forEach(window.clearTimeout);};
  },[host,room?.id,room?.is_test_room,room?.trophy_phase,key,paused]);

  if(!room||!s)return <main className="p-8 text-center"><ConnectionStatus {...sync}/><p>Connecting...</p></main>;
  const who=(p:string)=>players.find(x=>x.id===p)?.name||'Player';
  const eligible=s.roster.includes(id),setup=s.phase==='setup',answer=s.phase==='answer',decision=s.phase==='decision',results=s.phase==='results';
  const setupDone=count>=s.per,remaining=deadline===null?0:Math.max(0,deadline-(now||Date.now())),expired=deadline!==null&&remaining<=0;
  const showResults=results&&completedReveal===roundKey;
  const trusters=s.roster.filter(p=>s.choices[p]==='trust'),protectors=s.roster.filter(p=>s.choices[p]==='protect');
  const input=<textarea value={draft} onChange={e=>setDraft(e.target.value)} disabled={busy||!eligible} maxLength={setup?300:500} placeholder={setup?'What is something you would never admit?':'Type your private answer here…'} className="min-h-28 w-full flex-1 resize-none rounded-2xl border-2 border-sky-300 bg-white p-3 text-base outline-none focus:ring-2 focus:ring-sky-400 dark:border-sky-700 dark:bg-slate-800 sm:text-lg"/>;
  return <main className="flex h-dvh flex-col items-center overflow-hidden bg-gradient-to-br from-sky-100 via-blue-100 to-rose-100 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-16 text-slate-900 dark:from-slate-950 dark:via-indigo-950 dark:to-rose-950 dark:text-white sm:px-3">
    <GamePolishStyles/><style>{`
      @keyframes tfFloat{50%{transform:translateY(-6px) rotate(4deg)}}.tf-float{animation:tfFloat 2s ease-in-out infinite}
      @keyframes tfWave{10%{transform:translateY(-4px)}20%,100%{transform:none}}.tf-wave{animation:tfWave 2s infinite}
      @keyframes tfPop{from{opacity:0;transform:translateY(8px) scale(.94)}to{opacity:1;transform:none}}.tf-pop{animation:tfPop .35s ease-out both}
      @keyframes tfPulse{50%{box-shadow:0 0 18px #60a5fa77}}.tf-pulse{animation:tfPulse 1.4s ease-in-out infinite}
      @media(prefers-reduced-motion:reduce){.tf-float,.tf-wave,.tf-pop,.tf-pulse{animation:none!important}}
    `}</style>
    <HostMenu roomId={room.id} game="trust_fall" isHost={host}/>
    <p className="mb-1 shrink-0 text-sm font-black">{setup?'Question setup':`Round ${round} / ${s.total}`}</p>
    {host&&room.is_test_room&&<button type="button" className={`${secondary} mb-1 shrink-0`} onClick={()=>setPaused(v=>!v)}>{paused?'Resume bots':'Pause bots'}</button>}
    <section className="flex min-h-0 w-full max-w-2xl flex-1 flex-col gap-2 rounded-3xl bg-white/90 p-3 text-center shadow-xl dark:bg-slate-900/95">
      <ConnectionStatus {...sync}/>
      {room.trophy_phase?<div className="min-h-0 flex-1 overflow-y-auto"><TrophyStack trophies={room.game_trophies||[]} players={players} avatarUrls={avatars} isHost={host} busy={busy} onReturn={()=>void act('end')}/></div>:<>
        <h1 className="flex shrink-0 items-center justify-center gap-2 text-xl font-black text-sky-700 dark:text-sky-300"><HeartHandshake/>TRUST FALL</h1>
        {!setup&&<Streak s={s} showResults={showResults}/>}
        {deadline!==null&&<div className="shrink-0"><div className="mb-1 flex justify-between text-xs font-black"><span className="flex items-center gap-1"><Timer size={14}/>{setup?'Writing questions':'Trust or Protect'}</span><span className={remaining<=5000?'text-rose-600 dark:text-rose-300':''}>{Math.ceil(remaining/1000)}s</span></div><div className="h-2 overflow-hidden rounded-full bg-sky-100 dark:bg-slate-700"><div className={`h-full rounded-full transition-[width] duration-100 ${remaining<=5000?'bg-rose-500':'bg-sky-500'}`} style={{width:`${Math.min(100,remaining/(setup?45000*s.per:15000)*100)}%`}}/></div></div>}
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"><div className="flex min-h-full flex-col gap-2">
          {setup?<>
            <div className="rounded-2xl bg-sky-100 p-3 dark:bg-sky-950"><PenLine className="mx-auto mb-1 text-sky-600 dark:text-sky-300"/><h2 className="text-xl font-black">{setupDone?'Questions locked in!':`Write question ${Math.min(count+1,s.per)} / ${s.per}`}</h2><p className="mt-1 text-sm font-semibold">Anonymous question for the group.</p></div>
            {!eligible||setupDone?<Waiting message="Waiting for questions..." answered={s.submitted.length} total={s.roster.length}/>:<>{input}<VoteProgress answered={s.submitted.length} total={s.roster.length}/></>}
          </>:<>
            {(!results||showResults)&&<h2 key={`prompt:${roundKey}`} className="uncovered-question-enter shrink-0 break-words rounded-2xl border-2 border-sky-200 bg-sky-50 p-3 text-xl font-black leading-tight [overflow-wrap:anywhere] dark:border-sky-800 dark:bg-sky-950 sm:text-2xl">{room.current_question}</h2>}
            {answer&&(!eligible||done?<Waiting message="Waiting for answers..." answered={s.submitted.length} total={s.roster.length}/>:<><p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Your answer may be revealed.</p>{input}<VoteProgress answered={s.submitted.length} total={s.roster.length}/></>)}
            {decision&&<>
              <div className="flex items-center justify-center gap-1 rounded-xl bg-emerald-100 p-2 text-sm font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"><Lock size={16}/>{!eligible?'Watching this round':local?.choice?`You chose ${local.choice==='trust'?'Trust':'Protect'}.`:'Answer locked!'}</div>
              {decided||!eligible?<Waiting message="Waiting for choices..." answered={s.decided.length} total={s.roster.length}/>:<div className="flex flex-1 flex-col items-center justify-center gap-2"><svg viewBox="0 0 180 180" className="tf-float h-20 w-20" aria-hidden="true"><GhostArt mood="closed"/></svg><h3 className="text-xl font-black">Trust the group?</h3><VoteProgress answered={s.decided.length} total={s.roster.length}/></div>}
            </>}
            {results&&s.outcome&&(!showResults?<div className="flex flex-1 flex-col items-center justify-center gap-2"><HeartScene key={`heart:${roundKey}`} outcome={s.outcome} onComplete={()=>setCompletedReveal(roundKey)} roster={s.roster} choices={s.choices} who={who} avatars={avatars}/></div>:<>
              <div className={`tf-pop relative isolate rounded-2xl p-3 text-white ${colors[s.outcome]}`}>
                {s.outcome==='perfect'&&<CelebrationBurst kind="confetti" triggerKey={`trust:${roundKey}`}/>}
                {s.outcome==='perfect'?<HeartHandshake className="mx-auto mb-1 h-8 w-8"/>:s.outcome==='mutual'?<ShieldAlert className="mx-auto mb-1 h-8 w-8"/>:<HeartCrack className="mx-auto mb-1 h-8 w-8"/>}
                <h3 className="text-2xl font-black">{labels[s.outcome]}</h3>
                <p className="mt-1 text-sm font-black">{s.revealed.length} Uncovered · {s.safe.length} safe</p>
              </div>
              <ResultCelebration roundKey={`trust:${roundKey}`} uncovered={s.revealed.length>0}/>
              <div className="grid grid-cols-2 gap-2">{([{title:'Trust',list:trusters,trust:true},{title:'Protect',list:protectors,trust:false}]).map(g=><div key={g.title} className={`rounded-2xl p-2 ${g.trust?'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200':'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200'}`}><p className="mb-2 flex items-center justify-center gap-1 text-sm font-black">{g.trust?<Handshake size={16}/>:<Shield size={16}/>} {g.title} ({g.list.length})</p><div className="flex flex-wrap justify-center gap-2">{g.list.map(p=><div key={p} className="flex min-w-0 max-w-20 flex-col items-center gap-1"><PlayerAvatar name={who(p)} src={avatars[p]} size="sm"/><span className="max-w-full break-all text-xs font-bold">{who(p)}</span></div>)}</div></div>)}</div>
              {s.revealed.length>0&&<><h3 className="font-black">Uncovered</h3><div className={`grid gap-2 ${s.revealed.length===1?'grid-cols-1':'grid-cols-2'}`}>{s.revealed.map((a,i)=><div key={a.playerId} className="tf-pop flex min-w-0 flex-col" style={{animationDelay:`${Math.min(i,8)*60}ms`}}><PeekGhost/><div className="relative flex flex-1 flex-col items-center gap-2 rounded-2xl border-2 border-rose-300 bg-white p-3 pt-5 shadow-md dark:border-rose-700 dark:bg-slate-800"><span className="absolute -top-2 left-[15%] h-4 w-6 rounded-full border-2 border-violet-400 bg-white"/><span className="absolute -top-2 right-[15%] h-4 w-6 rounded-full border-2 border-violet-400 bg-white"/><PlayerAvatar name={who(a.playerId)} src={avatars[a.playerId]} size="sm"/><p className="max-w-full break-all font-black">{who(a.playerId)}</p><p className="w-full whitespace-pre-wrap break-words text-base font-bold text-rose-700 [overflow-wrap:anywhere] dark:text-rose-300">{a.answer}</p></div></div>)}</div></>}
              {s.safe.length>0&&<p className="flex items-center justify-center gap-1 text-sm font-bold text-emerald-700 dark:text-emerald-300"><Lock size={16}/>{s.safe.length} secrets protected</p>}
            </>)}
          </>}
        </div></div>
        <footer className="shrink-0 space-y-2">
          {eligible&&setup&&!setupDone&&<button className={primary} disabled={busy||expired||!draft.trim()} onClick={()=>void act('question',draft,count)}>{busy?'Saving…':'Submit Question'}</button>}
          {eligible&&answer&&!done&&<button className={primary} disabled={busy||!draft.trim()} onClick={()=>void act('answer',draft)}>{busy?'Saving…':'Lock In Answer'}</button>}
          {eligible&&decision&&!decided&&<><div className="grid grid-cols-2 gap-2"><button disabled={busy||expired} onClick={()=>void act('choose','trust')} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl bg-sky-600 p-2 text-white shadow-md active:scale-[.98] disabled:opacity-50"><Handshake size={28}/><span className="text-xl font-black">TRUST</span><span className="text-xs font-bold"></span></button><button disabled={busy||expired} onClick={()=>void act('choose','protect')} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl bg-rose-600 p-2 text-white shadow-md active:scale-[.98] disabled:opacity-50"><Shield size={28}/><span className="text-xl font-black">PROTECT</span><span className="text-xs font-bold"></span></button></div></>}
          {host&&showResults&&<button className={primary} disabled={busy} onClick={()=>void act('next')}><span className="flex items-center justify-center gap-2">{round>=s.total?'Finish Game':'Next Question'}<ArrowRight size={22}/></span></button>}
          {host&&!results&&<button className={`${secondary} py-1`} disabled={busy} onClick={()=>void act('prune')}>Remove disconnected players</button>}
        </footer>
      </>}
      {busy&&<p role="status" className="shrink-0 text-xs font-bold opacity-70">Saving…</p>}{error&&<p role="alert" className="shrink-0 break-words text-xs font-bold text-rose-600 dark:text-rose-300">{error}</p>}
      <p className="shrink-0 text-xs opacity-60">Playing as {name}</p>
    </section>
  </main>;
}
