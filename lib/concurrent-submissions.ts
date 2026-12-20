"use client";
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Room } from '@/lib/types';

type Mode = 'busted' | 'red_or_black' | 'wheel_of_secrets' | 'undercover';
type Context = {rid:string; mode:Mode; session:string; round:number; phase:string};
type Submission = {cmd:string; pid:string; body:string; count?:number};
type Receipt = {accepted:true; count?:number};
export const submissionKey = (c:Context|null) => c ? `${c.rid}:${c.session}:${c.round}:${c.phase}` : '';
export function submissionContext(room:Room|null, mode:Mode, state:{session:string;phase:string}|undefined):Context|null {
  return room && state ? {rid:room.id,mode,session:state.session,round:room.current_round,phase:state.phase} : null;
}
export async function submitIndependent(c:Context, a:Submission):Promise<Receipt> {
  const {data,error}=await supabase.rpc('uncovered_submit',{
    rid:c.rid,mode:c.mode,cmd:a.cmd,pid:a.pid,body:a.body,
    game_session:c.session,round_no:c.round,expected_phase:c.phase,expected_count:a.count??null,
  });
  if(error) throw new Error(error.message);
  if(data?.accepted!==true) throw new Error('Submission not confirmed. Please try again.');
  return data as Receipt;
}
export function useSubmission(context:Context|null, refresh:()=>void, report:(message:string)=>void) {
  const key=submissionKey(context);
  const latest=useRef(key); latest.current=key;
  const inFlight=useRef(new Set<string>());
  const failedQuestion=useRef<{key:string;body:string;count?:number}|null>(null);
  const [pending,setPending]=useState<{key:string;body:string}|null>(null);
  const [saved,setSaved]=useState<{key:string;body:string}|null>(null);
  async function send(a:Submission, onSaved?:(receipt:Receipt)=>void) {
    if(!context||inFlight.current.has(key))return;
    inFlight.current.add(key);setPending({key,body:a.body});report('');
    try {
      const retry=failedQuestion.current;
      const request=a.cmd==='question'&&retry?.key===key&&retry.body===a.body?{...a,count:retry.count}:a;
      if(a.cmd==='question')failedQuestion.current={key,body:a.body,count:request.count};
      const receipt=await submitIndependent(context,request);
      if(failedQuestion.current?.key===key)failedQuestion.current=null;
      if(latest.current===key){setSaved({key,body:a.body});onSaved?.(receipt);}
    } catch(e) {if(latest.current===key)report(e instanceof Error?e.message:'Could not save. Try again.');}
    finally {inFlight.current.delete(key);setPending(p=>p?.key===key?null:p);refresh();}
  }
  return {send,pending:pending?.key===key?pending.body:null,saved:saved?.key===key?saved.body:null};
}
// Only one vote request at a time per phase. While it is in flight, keep the
// newest tap and send it next, so network completion order cannot reverse votes.
export function useLiveVote(context:Context|null,pid:string,refresh:()=>void,report:(message:string)=>void) {
  const key=submissionKey(context);
  const latest=useRef(key);latest.current=key;
  const jobs=useRef(new Map<string,{desired:string}>());
  const [local,setLocal]=useState<{key:string;value:string}|null>(null);
  const [sending,setSending]=useState<string|null>(null);
  async function vote(value:string) {
    if(!context||context.phase!=='vote')return;
    setLocal({key,value});report('');
    const existing=jobs.current.get(key);
    if(existing){existing.desired=value;return;}
    const job={desired:value};jobs.current.set(key,job);setSending(key);
    try {
      while(latest.current===key){
        const next=job.desired;
        await submitIndependent(context,{cmd:'vote',pid,body:next});
        refresh();
        if(job.desired===next)break;
      }
    } catch(e){if(latest.current===key){setLocal(null);report(e instanceof Error?e.message:'Vote not saved. Try again.');}}
    finally{jobs.current.delete(key);setSending(old=>old===key?null:old);refresh();}
  }
  return {vote,local:local?.key===key?local.value:null,sending:sending===key};
}
function botDelay(speed:string){return speed==='simultaneous'?2000:speed==='instant'?250:speed==='slow'?5000+Math.random()*7000:800+Math.random()*3200;}
// Independent bot timers are keyed to the phase, not the changing revision.
// In simultaneous mode all pending bots issue real concurrent RPCs.
export function useConcurrentBots(context:Context|null,room:Room|null,enabled:boolean,build:(pid:string)=>Submission|null,refresh:()=>void,report:(message:string)=>void) {
  const key=submissionKey(context);
  const speed=room?.test_config?.speed||'random';
  const botKey=(room?.test_bot_ids||[]).join(',');
  const callbacks=useRef({build,refresh,report});callbacks.current={build,refresh,report};
  useEffect(()=>{
    if(!enabled||!context||!botKey)return;
    let disposed=false;
    const timers=new Map<string,number>();
    const ids=botKey.split(',');
    function schedule(pid:string,delay:number,count?:number,attempt=0){
      if(disposed)return;
      timers.set(pid,window.setTimeout(async()=>{
        if(disposed)return;
        const action=callbacks.current.build(pid);
        if(!action)return;
        try {
          const receipt=await submitIndependent(context!,{...action,count:action.cmd==='question'?count:undefined});
          callbacks.current.refresh();
          if(!disposed&&action.cmd==='question'&&receipt.count!==undefined&&receipt.count<(room?.wheel_state?.per??1))schedule(pid,botDelay(speed),receipt.count);
        } catch(e){
          callbacks.current.refresh();
          if(disposed)return;
          // Do not retry an ambiguous question write with a new question.
          if(action.cmd!=='question'&&attempt<2)schedule(pid,800,count,attempt+1);
          else callbacks.current.report('Test bot: '+(e instanceof Error?e.message:'Submission failed.')); 
        }
      },delay));
    }
    for(const pid of ids)schedule(pid,botDelay(speed));
    return()=>{disposed=true;for(const timer of timers.values())window.clearTimeout(timer);};
  },[key,enabled,botKey,speed]);
}
