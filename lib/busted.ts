import { supabase } from '@/lib/supabase';
import { getSpicyQuestions, generateSpicyQuestion } from '@/lib/spicy';
import { getPartyQuestions } from '@/lib/party';
import type { Player } from '@/lib/types';
export type BustedState = {session:string; phase:'answer'|'turn'|'hold'|'dealer'|'results'; rev:number; roster:string[]; idx:number; hands:Record<string,number[]>; dealer:number[]; submitted:string[]; answered:number; outcomes:Record<string,{outcome:string;score:number;answer?:string}>; total:number};
export function score(cards:number[]) {let n=cards.reduce((a,c)=>a+Math.min(c%13+1,10),0);if(cards.some(c=>c%13===0)&&n+10<=21)n+=10;return n;}
export async function startBusted(rid:string,players:Player[],rounds:number){
 const [s,p]=await Promise.all([getSpicyQuestions(),getPartyQuestions()]);if(s.error||p.error)throw new Error(s.error?.message||p.error?.message);
 const pool=[...(s.data||[]).map(q=>{const x=generateSpicyQuestion(q,players);return {prompt:x.prompt,type:x.type,one:x.optionOne,two:x.optionTwo}}),...(p.data||[]).filter(q=>q.type==='never_have_i_ever').map(q=>({prompt:q.prompt,type:q.type,one:'I Have',two:'I Have Never'}))];
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 const valid=pool.filter(q=>q.one!==q.two&&q.one&&q.two);
 if(valid.length<rounds)throw new Error('Not enough questions');const {error}=await supabase.rpc('busted_action',{rid,cmd:'start',rounds,plan:valid.slice(0,rounds)});if(error)throw new Error(error.message);
}
