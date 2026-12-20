import {supabase} from '@/lib/supabase';
import {getPartyQuestions} from '@/lib/party';
import {getSpicyQuestions,createPlayerTokenReplacer} from '@/lib/spicy';
import type {Player} from '@/lib/types';
export type UndercoverState={session:string;rev:number;deadline?:number;revealAt?:number;phase:'answer'|'discussion'|'vote'|'suspense'|'verdict';roster:string[];submitted:string[];voted:string[];cleared:string[];answers?:Record<string,string>;votes?:Record<string,string>;accused?:string;caught?:boolean;finished?:boolean;imposter?:string;questions?:{real:string;fake:string}[]};
export async function startUndercover(rid:string,players:Player[]){
 const [p,s]=await Promise.all([getPartyQuestions(),getSpicyQuestions()]);if(p.error||s.error)throw new Error(p.error?.message||s.error?.message);
 const plan=['never_have_i_ever','how_many_shots','player_choice'].map(type=>{const pool=[...(p.data||[]).filter(q=>q.type===(type==='player_choice'?'most_likely':type)),...(type==='player_choice'?(s.data||[]).filter(q=>q.type==='player_choice'):[])];const prompts=[...new Set(pool.flatMap(q=>Array.from({length:5},()=>createPlayerTokenReplacer(players)(q.prompt))))];if(prompts.length<2)throw new Error('Not enough distinct questions for '+type);const real=prompts.splice(Math.floor(Math.random()*prompts.length),1)[0];return {type,real,fake:prompts[Math.floor(Math.random()*prompts.length)]};});
 const {error}=await supabase.rpc('undercover_action',{rid,cmd:'start',plan});if(error)throw new Error(error.message);
}
