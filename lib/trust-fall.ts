import {supabase} from '@/lib/supabase';
export type TrustChoice='trust'|'protect';
export type TrustPhase='setup'|'answer'|'decision'|'results';
export type TrustOutcome='perfect'|'broken'|'mutual';
export type TrustFallState={session:string;rev:number;phase:TrustPhase;deadline:number|null;roster:string[];per:number;total:number;counts:Record<string,number>;submitted:string[];decided:string[];streak:number;previousStreak:number;outcome:TrustOutcome|null;revealAt:number|null;choices:Record<string,TrustChoice>;revealed:{playerId:string;answer:string}[];safe:string[]};
export type TrustReceipt={accepted:true;count?:number|null};
export async function startTrustFall(rid:string,per:number){
  const {data,error}=await supabase.rpc('trust_fall_action',{rid,cmd:'start',per});
  if(error||data?.accepted!==true)throw new Error(error?.message||'Could not start Trust Fall');
}
export async function trustAction(rid:string,s:TrustFallState,round:number,cmd:string,pid='',body='',count?:number):Promise<TrustReceipt>{
  if(cmd==='withdraw')throw new Error('Answers cannot be withdrawn.');
  const {data,error}=await supabase.rpc('trust_fall_action',{rid,cmd,pid,body,game_session:s.session,round_no:round,expected_phase:s.phase,expected_count:count??null});
  if(error||data?.accepted!==true)throw new Error(error?.message||'Action not confirmed. Try again.');
  return data as TrustReceipt;
}
export function botChoice(behavior:string,index:number,random=Math.random()):TrustChoice{
  if(behavior==='trust')return 'trust';
  if(behavior==='protect')return 'protect';
  if(behavior==='one')return index===0?'protect':'trust';
  if(behavior==='mixed')return index%2===0?'protect':'trust';
  return random<.5?'trust':'protect';
}
