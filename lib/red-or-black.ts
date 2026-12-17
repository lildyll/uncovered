import {supabase} from '@/lib/supabase';
import {getSpicyQuestions,generateSpicyQuestion} from '@/lib/spicy';
import {getPartyQuestions,generatePartyQuestion} from '@/lib/party';
import type {Player} from '@/lib/types';
export type Color='red'|'black'|'green';
export const pockets=['0','32','15','19','4','21','2','25','17','34','6','27','13','00','36','11','30','8','23','10','5','24','16','33','1','20','000','14','31','9','22','18','29','7','28','12','35','3','26'];
export function pocketColor(n:string):Color{return Number(n)===0?'green':[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36].includes(Number(n))?'red':'black';}
export type RedBlackState={session:string;rev:number;phase:'answer'|'pick'|'ready'|'spin'|'results';roster:string[];dealer:string;total:number;submitted:string[];picked:string[];spinAt?:number; pocket?:number;revealed:{playerId:string;answer:string}[];safe:string[];colors?:Record<string,Color>};
export async function startRedBlack(rid:string,players:Player[],rounds:number){
 const [s,p]=await Promise.all([getSpicyQuestions(),getPartyQuestions()]);if(s.error||p.error)throw new Error(s.error?.message||p.error?.message);
 const pool=[...(s.data||[]).map(q=>generateSpicyQuestion(q,players)),...(p.data||[]).filter(q=>q.type==='never_have_i_ever'||(q.type==='would_you_rather'&&q.option_one&&q.option_two)).map(q=>generatePartyQuestion(q,players))].filter(q=>q.optionOne&&q.optionTwo&&q.optionOne!==q.optionTwo).map(q=>({prompt:q.prompt,type:q.type,one:q.optionOne,two:q.optionTwo}));
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 if(pool.length<rounds)throw new Error('Not enough questions');const {error}=await supabase.rpc('red_black_action',{rid,cmd:'start',rounds,plan:pool.slice(0,rounds)});if(error)throw new Error(error.message);
}
