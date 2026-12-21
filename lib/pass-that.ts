import {supabase} from '@/lib/supabase';
export type PassPhase='setup'|'decision'|'answer'|'group'|'results';
export type PassThatState={session:string;rev:number;phase:PassPhase;turn:number;deadline:number|null;roster:string[];starter:string|null;active:string|null;tickets:Record<string,number>;trail:string[];heat:number;group:boolean;earned:boolean;decisionTimedOut?:boolean;outcome:'answered'|'skipped'|'group'|null;per:number;total:number;counts:Record<string,number>;submitted:string[];revealed:{playerId:string;answer:string}[]};
export type PassReceipt={accepted:true;count?:number|null};
export async function startPassThat(rid:string,per:number){
  const {data,error}=await supabase.rpc('pass_that_action',{rid,cmd:'start',per});
  if(error||data?.accepted!==true)throw new Error(error?.message||'Could not start Pass That!');
}
export async function passAction(rid:string,s:PassThatState,round:number,cmd:string,pid='',body='',count?:number):Promise<PassReceipt>{
  const {data,error}=await supabase.rpc('pass_that_action',{rid,cmd,pid,body,game_session:s.session,round_no:round,expected_phase:s.phase,expected_turn:s.turn,expected_count:count??null});
  if(error||data?.accepted!==true)throw new Error(error?.message||'Action not confirmed. Try again.');
  return data as PassReceipt;
}
