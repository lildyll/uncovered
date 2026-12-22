"use client";
import {useEffect,useRef,useState} from 'react';
import {useParams,useSearchParams} from 'next/navigation';
import {Target,Lock,PenLine, Sparkles, Users, Gem, Ghost as GhostIcon} from 'lucide-react';
import {supabase} from '@/lib/supabase';
import {useRoomSync} from '@/lib/use-room-sync';
import {useGameRoster} from '@/lib/use-game-roster';
import {submissionContext,useSubmission,useConcurrentBots} from '@/lib/concurrent-submissions';
import type {Room} from '@/lib/types';
import type {WheelEntry} from '@/lib/wheel-of-secrets';
import HostMenu from '@/components/HostMenu';
import ConnectionStatus from '@/components/ConnectionStatus';
import PlayerAvatar from '@/components/PlayerAvatar';
import TrophyStack from '@/components/TrophyStack';
import ResultCelebration from '@/components/ResultCelebration';
import {GamePolishStyles,VoteProgress} from '@/components/GamePolish';
import {useRoomAvatarUrls} from '@/lib/use-room-avatar-urls';
const labels:Record<string,string>={double:'Double Trouble',jackpot:'Jackpot',choice:"Dealer's Choice"};
const colors=['#be123c','#2563eb','#059669','#7c3aed','#db2777','#b45309','#0891b2'];
const SPIN_MS=3000;
const LAND_HOLD_MS=350;
function Wheel({entries,landed,spinAt,localStart,spinning=false,who,avatars}:{entries:WheelEntry[];landed?:string;spinAt?:number;localStart?:number;spinning?:boolean;who:(p:string)=>string;avatars:Record<string,string>}){
 // Keep the server's weights and selected ID; only change visual ordering.
 const regular=entries.filter(e=>e.kind==='player');
 const specials=entries.filter(e=>e.kind!=='player');
 const ordered:WheelEntry[]=[];
 regular.forEach((entry,i)=>{
   ordered.push(entry);
   specials.forEach((special,j)=>{if(i===Math.max(0,Math.floor((j+1)*regular.length/specials.length)-1))ordered.push(special);});
 });
 if(!regular.length)ordered.push(...specials);
 const total=ordered.reduce((a,e)=>a+e.weight,0);let cursor=0;
 const slices=ordered.map((e,i)=>{const start=cursor;cursor+=360*e.weight/total;return {...e,start,end:cursor,mid:(start+cursor)/2,color:e.kind==='player'?colors[i%colors.length]: ({double:'#9333ea',jackpot:'#b45309',choice:'#be185d'}[e.kind as 'double'|'jackpot'|'choice']||'#92400e')};});
 const target=slices.find(e=>e.id===landed);
 const rotation=2520+360-(target?.mid??0);
 const rotor=useRef<SVGGElement>(null);
 useEffect(()=>{
   const node=rotor.current;if(!node)return;
   if(!spinAt||!landed){node.setAttribute('transform','rotate(0 160 160)');return;}
   if(localStart===undefined){
     node.setAttribute('transform',`rotate(${spinning?0:rotation} 160 160)`);
     return;
   }
   let frame=0;
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   const tick=()=>{
     const t=reduced?1:Math.min(1,Math.max(0,(performance.now()-localStart)/SPIN_MS));
     const ease=1-(1-t)**2;
     node.setAttribute('transform',`rotate(${rotation*ease} 160 160)`);
     if(t<1)frame=requestAnimationFrame(tick);
   };
   tick();return()=>cancelAnimationFrame(frame);
 },[spinAt,landed,rotation,localStart,spinning]);
 const pt=(a:number,r:number)=>[160+Math.sin(a*Math.PI/180)*r,160-Math.cos(a*Math.PI/180)*r];
 return <svg viewBox="0 0 320 320" className="mx-auto block w-full max-w-[320px]" role="img" aria-label="Wheel of Secrets"><circle cx="160" cy="160" r="155" fill="#78350f" stroke="#fde68a" strokeWidth="4"/>{Array.from({length:32},(_,i)=>{const [x,y]=pt(i*360/32,146);return <circle key={i} cx={x} cy={y} r="3" fill="#fef3c7" className="ws-light" style={{animationDelay:`${i%4*120}ms`}}/>;})}<g ref={rotor}>{slices.map(e=>{const a=pt(e.start,135),b=pt(e.end,135),t=pt(e.mid,100);const name=e.kind==='player'?who(e.id):labels[e.kind];return <g key={e.id}><path d={`M160 160 L${a.join(' ')} A135 135 0 ${e.end-e.start>180?1:0} 1 ${b.join(' ')} Z`} fill={e.color} stroke="#fde68a"/><g transform={`translate(${t.join(' ')}) rotate(${e.mid})`}>{e.kind==='player'&&<><circle r="12" cy="-5" fill="#ffffff55"/>{avatars[e.id]?<image href={avatars[e.id]} x="-10" y="-15" width="20" height="20"/>:<text y="-1" textAnchor="middle" fill="white" fontSize="12">{name[0]}</text>}</>}{e.kind==='player'?<text y="17" textAnchor="middle" fill="white" fontWeight="bold" fontSize="9">{name.slice(0,9)}</text>:<SpecialWheelIcon type={e.kind} size={Math.min(24, 2 * 100 * Math.sin((e.end-e.start)*Math.PI/360) * .75)}/>}</g></g>;})}<circle cx="160" cy="160" r="27" fill="#fbbf24" stroke="#fef3c7" strokeWidth="3"/><text x="160" y="169" textAnchor="middle" fontSize="25" fill="#78350f">?</text></g><path d="M146 0 L174 0 L160 30Z" fill="#fef3c7" stroke="#b45309" strokeWidth="2"/></svg>;
}
function PeekGhost(){return <svg aria-hidden="true" viewBox="0 0 180 78" className="ws-peek mx-auto block h-16 w-full max-w-44 sm:h-20"><path d="M30 78V65a60 60 0 0 1 120 0v13" fill="white" stroke="#a78bfa" strokeWidth="5"/><ellipse cx="65" cy="55" rx="7" ry="10" fill="#4c1d95"/><ellipse cx="105" cy="55" rx="7" ry="10" fill="#4c1d95"/></svg>}
function Ghost({spinning=false}:{spinning?:boolean}){return <svg aria-hidden="true" viewBox="0 0 180 180" className={`${spinning?'ws-push':'ws-float'} h-full w-full`}><path d="M30 145V72a60 60 0 0 1 120 0v73q-10 19-25 0-17 19-35 0-18 19-35 0-15 19-25 0Z" fill="white" stroke="#a78bfa" strokeWidth="5"/><ellipse cx="65" cy="59" rx="7" ry="10" fill="#4c1d95"/><ellipse cx="105" cy="59" rx="7" ry="10" fill="#4c1d95"/><path d="M70 77 Q85 84 100 77 Q85 105 70 77Z" fill="#4c1d95"/><path d="M85 112 L62 100 L62 124 Z M85 112 L108 100 L108 124 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="3"/></svg>}
function SpecialWheelIcon({ type, size = 24 }: { type: string; size?: number }) {
  const Icon = type === 'double' ? Users : type === 'jackpot' ? Gem : GhostIcon;
  return <Icon x={-size / 2} y={-size / 2} width={size} height={size} stroke="white" strokeWidth={2.2} aria-hidden="true" />;
}
export default function WheelPage(){
 const {code}=useParams<{code:string}>();const params=useSearchParams();const id=params.get('playerId')||'',name=params.get('name')||'Player',host=params.get('host')==='true';
 const [room,setRoom]=useState<Room|null>(null),[text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[paused,setPaused]=useState(false),[mine,setMine]=useState<{session:string;count:number}|null>(null);const lock=useRef(false);

 const players=useGameRoster(room?.id||'');const avatars=useRoomAvatarUrls(room?.id||'',players);const s=room?.wheel_state;
 const sync=useRoomSync(code,async r=>{if(!r.game_started){window.location.replace(`/${host?'host':'room'}/${code}?name=${encodeURIComponent(name)}&playerId=${encodeURIComponent(id)}`);return;}setRoom(r);},2500);
 // Each observed spin gets one local monotonic clock, independent of room revisions.
 const spinKey=s?.spinAt?`${s.session}:${room?.current_round}:${s.spinAt}`:'';
 const [visualSpin,setVisualSpin]=useState<{key:string;start:number;done:boolean}|null>(null);
 const spinClock=useRef<{key:string;start:number}|null>(null);
 useEffect(()=>{
   if(s?.phase!=='spin'||!spinKey)return;
   if(spinClock.current?.key!==spinKey)spinClock.current={key:spinKey,start:performance.now()};
   const start=spinClock.current.start;
   setVisualSpin(old=>old?.key===spinKey?old:{key:spinKey,start,done:false});
 },[spinKey,s?.phase]);
 const localStart=visualSpin?.key===spinKey?visualSpin?.start:undefined;
 useEffect(()=>{
   if(localStart===undefined)return;
   const timer=window.setTimeout(()=>setVisualSpin(old=>old?.key===spinKey?{...old,done:true}:old),Math.max(0,localStart+SPIN_MS+LAND_HOLD_MS-performance.now()));
   return()=>window.clearTimeout(timer);
 },[spinKey,localStart]);
 const holding=Boolean(spinKey&&visualSpin?.key===spinKey&&!visualSpin.done);
 const displayPhase=holding?'spin':s?.phase;
 const myCount=mine?.session===s?.session?mine?.count:null;
 useEffect(()=>{if(!room||s?.phase!=='setup')return;let live=true;const session=s.session;void supabase.rpc('wheel_my_count',{rid:room.id,pid:id}).then(({data,error})=>{if(live&&!error)setMine(old=>({session,count:Math.max(old?.session===session?old.count:0,Number(data)||0)}));else if(live&&error)setError(error.message);});return()=>{live=false;};},[room?.id,s?.session,s?.rev,id]);
 useEffect(()=>setText(''),[s?.session,room?.current_round,s?.phase]);
 const context=submissionContext(room,'wheel_of_secrets',s);
 const submission=useSubmission(context,sync.reconnect,setError);
 const backgroundLock=useRef(false);
 async function act(cmd:string,pid=id,body='',background=false){
   if(!room||!s)return;
   if(cmd==='question'||cmd==='answer'){await submission.send({cmd,pid,body:body ,count:cmd==='question'?myCount??undefined:undefined} ,receipt=>{if(cmd==='question'&&receipt.count!==undefined)setMine({session:s.session,count:receipt.count});setText('');});return;}
   const guard=background?backgroundLock:lock;
   if(guard.current)return;guard.current=true;if(!background){setBusy(true);setError('');}
   try{const {error}=await supabase.rpc('wheel_action',{rid:room.id,cmd,pid,body,revision:s.rev});if(error)throw error;}
   catch(e){setError(e instanceof Error?e.message:String((e as {message?:string})?.message||e));}
   finally{guard.current=false;if(!background)setBusy(false);sync.reconnect();}
 }
 useConcurrentBots(context,room,Boolean(host&&room?.is_test_room&&!paused&&s&&['setup','answer'].includes(s.phase)&&!room.trophy_phase),pid=>{if(!s?.roster.includes(pid)||s.submitted.includes(pid))return null;const choices=s.phase==='setup'?['What is your funniest secret?','What is your biggest pet peeve?','What is your most embarrassing moment?']:['I forgot a birthday.','I once missed my own party.','I pretended to know a song.'];return {cmd:s.phase==='setup'?'question':'answer',pid,body:choices[Math.floor(Math.random()*choices.length)]};},sync.reconnect,setError);
 useEffect(()=>{
   if(!host||!room||!s||room.trophy_phase||s.phase!=='spin'||!s.spinAt||localStart===undefined)return;
   let cancelled=false;let timer:number;
   const run=async()=>{
     await act('finish_spin',id,'',true);
     if(!cancelled)timer=window.setTimeout(run,300);
   };
   timer=window.setTimeout(run,Math.max(0,localStart+SPIN_MS+LAND_HOLD_MS-performance.now()));
   return()=>{cancelled=true;window.clearTimeout(timer);};
 },[host,room?.id,room?.trophy_phase,s?.session,s?.phase,s?.spinAt,s?.rev,id,localStart]);
 useEffect(()=>{if(!host||!s||!room||room.trophy_phase)return;let cmd='',pid=id,body='',delay=800;const bots=room.test_bot_ids||[];if(room.is_test_room&&!paused){if(s.phase==='ready'&&s.dealer&&bots.includes(s.dealer)){pid=s.dealer;cmd='spin';}else if(s.phase==='choice'&&!holding&&s.chooser&&bots.includes(s.chooser)){pid=s.chooser;cmd='choose';const others=s.roster.filter(p=>p!==pid);body=others[Math.floor(Math.random()*others.length)]||'';}delay=room.test_config?.speed==='slow'?5000:room.test_config?.speed==='instant'?250:1000;}if(!cmd)return;let cancelled=false;let timer:number;const run=async()=>{await act(cmd,pid,body,true);if(!cancelled)timer=window.setTimeout(run,1500);};timer=window.setTimeout(run,delay);return()=>{cancelled=true;window.clearTimeout(timer);};},[s?.rev,host,paused,room?.id,room?.trophy_phase,holding]);

 if(!room||!s)return <main className="p-8 text-center"><ConnectionStatus {...sync}/><p>Connecting...</p></main>;
 const who=(p:string)=>players.find(x=>x.id===p)?.name||'Player';const done=s.submitted.includes(id)||(s.phase==='setup'?(myCount??0)>=s.per:submission.saved!==null);const entries=s.entries.length?s.entries:[...s.roster.map(p=>({id:p,kind:'player',weight:10})),...Object.keys(labels).map(k=>({id:k,kind:k,weight:5}))];const btn='rounded-2xl bg-amber-500 p-3 text-xl font-black text-slate-950 disabled:opacity-50';const key=`${s.session}:${room.current_round}`;
 return <main className="flex h-dvh flex-col items-center overflow-hidden bg-emerald-100 px-3 pt-16 pb-3 text-slate-900 dark:bg-emerald-950 dark:text-white"><GamePolishStyles/><style>{`@keyframes wsPush{0%,100%{transform:translate(0,0) rotate(0)}15%{transform:translate(-18px,-10px) rotate(-25deg)}35%{transform:translate(5px,3px) rotate(12deg)}50%{transform:translate(0,0)}}.ws-push{animation:wsPush .85s ease-out 1,wsFloat 2s ease-in-out .85s infinite}@keyframes wsSecret{from{opacity:0;transform:translateY(12px) scale(.95)}to{opacity:1;transform:none}}.ws-secret{animation:wsSecret .35s ease-out both}@keyframes wsFloat{50%{transform:translateY(-6px) rotate(5deg)}}.ws-float{animation:wsFloat 2s ease-in-out infinite}@keyframes wsWave{10%{transform:translateY(-4px)}20%,100%{transform:none}}.ws-wave{animation:wsWave 2s infinite}@keyframes wsLight{50%{opacity:.35}}.ws-light{animation:wsLight 1s infinite}@keyframes wsPeek{from{transform:translateY(25px)}to{transform:translateY(0)}}.ws-peek{animation:wsPeek .45s ease-out both}@keyframes wsShine{0%{transform:translateX(-150%)}100%{transform:translateX(150%)}}.ws-shine{position:relative;overflow:hidden}.ws-shine:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent,rgba(255,255,255,.22),transparent);animation:wsShine 1.1s ease-out 1;pointer-events:none}.ws-input:focus{outline:2px solid currentColor;outline-offset:2px}@media(prefers-reduced-motion:reduce){.ws-peek,.ws-shine:after,.ws-float,.ws-wave,.ws-light,.ws-push,.ws-secret{animation:none}}`}</style><HostMenu roomId={room.id} game="wheel_of_secrets" isHost={host}/><p className="mb-2 font-bold">{displayPhase==='setup'?'Question setup':`Round ${room.current_round} / ${s.total}`}</p>{host&&room.is_test_room&&<button type="button" className="mb-2 rounded-xl border border-amber-400 bg-amber-100 px-4 py-2 text-sm font-bold text-amber-950 dark:bg-amber-900 dark:text-amber-100" onClick={()=>setPaused(!paused)}>{paused?'Resume bots':'Pause bots'}</button>}<section className="flex min-h-0 w-full max-w-2xl flex-1 flex-col rounded-3xl bg-white/80 p-3 text-center shadow-xl dark:bg-slate-900"><ConnectionStatus {...sync}/>{room.trophy_phase?<div className="overflow-y-auto"><TrophyStack trophies={room.game_trophies||[]} players={players} avatarUrls={avatars} isHost={host} busy={busy} onReturn={()=>void act('end')}/></div>:<><h1 className="flex justify-center gap-2 font-black text-amber-700 dark:text-amber-300"><Target/>WHEEL OF SECRETS</h1><div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden"><div className={`flex min-h-full flex-col gap-3 ${displayPhase==='results'&&(s.revealed?.length||0)>1?'justify-start':'justify-center'}`}>{(displayPhase==='setup'||displayPhase==='answer')&&<div key={displayPhase} className={`ws-secret rounded-2xl p-4 ${displayPhase==='setup'?'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200':'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'}`}><div className="flex items-center justify-center gap-2 text-lg font-black uppercase tracking-wide">{displayPhase==='setup'?<PenLine/>:<Lock/>}{displayPhase==='setup'?'Create a question':'Answer the question'}</div><p className="mt-1 text-sm font-semibold">{displayPhase==='setup'?'Write something for the whole group to answer.':'Answer honestly. Only the wheel can uncover your secret.'}</p></div>}<h2 key={`${key}:${displayPhase==='setup'?'setup':'play'}`} className="uncovered-question-enter text-xl font-black">{displayPhase==='setup'?`Write a question for everyone (${Math.min((myCount??0)+1,s.per)}/${s.per})`:room.current_question}</h2>{(displayPhase==='setup'||displayPhase==='answer')?(done?<div className="flex flex-col items-center gap-3"><div className="ws-float w-28"><Wheel entries={entries} who={who} avatars={avatars}/></div><b>{displayPhase==='setup'?'Questions submitted!':'Secret locked in!'}</b><p>{'Waiting for everyone...'.split('').map((c,i)=><span key={i} className="ws-wave inline-block" style={{animationDelay:`${i*45}ms`}}>{c===' '?'\u00a0':c}</span>)}</p><VoteProgress answered={s.submitted.length} total={s.roster.length}/></div>:<textarea disabled={submission.pending!==null} value={text} onChange={e=>setText(e.target.value)} maxLength={displayPhase==='setup'?300:500} placeholder={displayPhase==='setup'?'Example: What is your biggest secret?':'Type your private answer here…'} className={`ws-input min-h-36 w-full rounded-2xl border-2 bg-white p-4 text-lg dark:bg-slate-800 ${displayPhase==='setup'?'border-violet-400':'border-emerald-400'}`}/>):<>{displayPhase!=='results'&&<div className="rounded-2xl bg-emerald-900 p-2 text-white"><div className="mb-1 flex items-center justify-center gap-2 text-sm font-bold text-amber-200">{s.dealer&&<PlayerAvatar name={who(s.dealer)} src={avatars[s.dealer]} size="sm"/>}Dealer: {who(s.dealer||'')}</div><div className="relative mx-auto w-full max-w-[320px] overflow-hidden"><Wheel entries={entries} landed={s.landed} spinAt={s.spinAt} localStart={localStart} spinning={displayPhase==='spin'} who={who} avatars={avatars}/><div className="pointer-events-none absolute bottom-0 right-0 h-24 w-24 sm:h-32 sm:w-32"><Ghost spinning={displayPhase==='spin'}/></div></div><div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-semibold text-amber-200"><span className="inline-flex items-center gap-1"><Users size={14} aria-hidden="true"/> Double Trouble</span><span className="inline-flex items-center gap-1"><Gem size={14} aria-hidden="true"/> Jackpot</span><span className="inline-flex items-center gap-1"><GhostIcon size={14} aria-hidden="true"/> Dealer&apos;s Choice</span></div><p className="mt-2 text-lg font-black text-amber-200">{displayPhase==='ready'?(s.dealer===id?'Your turn to spin!':`Waiting for ${who(s.dealer||'')} to spin...`):displayPhase==='spin'?'Whose secret will be uncovered?':labels[s.landed||'']||who(s.landed||'')}</p></div>}{displayPhase==='choice'&&<><b>{who(s.chooser||'')} chooses a player!</b>{s.chooser===id&&s.roster.filter(p=>p!==id).map(p=><button key={p} className={btn} disabled={busy} onClick={()=>void act('choose',id,p)}>{who(p)}</button>)}</>}{displayPhase==='results'&&<><ResultCelebration roundKey={key} uncovered={Boolean(s.revealed?.length)}/><div className={`grid w-full items-stretch gap-2 sm:gap-3 ${(s.revealed?.length||0)>1?'grid-cols-2':'grid-cols-1'}`}>{(s.revealed||[]).map(r=><div key={r.playerId} className={`ws-secret relative mx-auto flex h-full min-w-0 w-full flex-col rounded-2xl bg-emerald-900 p-2 text-white ${(s.revealed?.length||0)>1?'sm:p-3':'max-w-md p-4'}`}><div className="relative flex h-full flex-col"><PeekGhost/><div className="relative flex flex-1 flex-col rounded-2xl border-2 border-amber-400 bg-white p-2 pt-5 text-slate-900 shadow-xl dark:bg-slate-800 dark:text-white sm:p-4 sm:pt-6"><span aria-hidden="true" className="absolute -top-3 left-[18%] h-5 w-7 -rotate-12 rounded-full border-2 border-violet-400 bg-white shadow-sm"/><span aria-hidden="true" className="absolute -top-3 right-[18%] h-5 w-7 rotate-12 rounded-full border-2 border-violet-400 bg-white shadow-sm"/><div className="flex flex-col items-center gap-2"><PlayerAvatar name={who(r.playerId)} src={avatars[r.playerId]} size="md"/><b className="max-w-full break-words text-base sm:text-xl">{who(r.playerId)}</b><span className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-widest text-rose-600 dark:text-rose-300"><Sparkles size={14}/> Uncovered!</span></div><p className="mt-3 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-base font-bold sm:text-xl">{r.answer}</p></div></div></div>)}</div><p className="font-bold"><Lock className="inline h-4 w-4"/> {s.roster.length-(s.revealed?.length||0)} secrets protected</p></>}</>}</div></div><footer className="shrink-0 space-y-2 pt-2">{(displayPhase==='setup'||displayPhase==='answer')&&!done&&<button className={`${btn} w-full`} disabled={submission.pending!==null||!text.trim()||(displayPhase==='setup'&&myCount==null)} onClick={()=>void act(displayPhase==='setup'?'question':'answer',id,text)}>{submission.pending!==null?'Saving…':displayPhase==='setup'?'Submit Question':'Lock In Secret'}</button>}{s.dealer===id&&displayPhase==='ready'&&<button className={`${btn} ws-shine w-full`} disabled={busy} onClick={()=>void act('spin')}>Spin the Wheel</button>}{host&&displayPhase==='results'&&<button className={`${btn} w-full`} disabled={busy} onClick={()=>void act('next')}>{room.current_round>=s.total?'Finish Game':'Next Question'}</button>}{host&&['setup','answer','choice','ready'].includes(displayPhase??'')&&<button className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200" disabled={busy} onClick={()=>void act('skip')}>Remove departed players</button>}</footer></>}{submission.pending!==null&&<p role="status" className="text-xs font-bold opacity-70">Saving your submission…</p>}{error&&<p className="text-red-500">{error}</p>}<p className="text-xs opacity-60">Playing as {name}</p></section></main>;
}
