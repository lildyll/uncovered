import { supabase } from '@/lib/supabase';
import { getSpicyQuestions, createPlayerTokenReplacer } from '@/lib/spicy';
import { getPartyQuestions } from '@/lib/party';
import { makeUncoveredRounds, type UncoveredFrequency } from '@/lib/game-settings';
import type { Player } from '@/lib/types';
function shuffle<T>(a:T[]) { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]];} return b; }
export async function startSpot(rid:string, players:Player[], turns:number, frequency:UncoveredFrequency, anonymous:boolean, forceUncovered = false) {
 const [s,p]=await Promise.all([getSpicyQuestions(),getPartyQuestions()]);
 if(s.error||p.error) throw new Error(s.error?.message||p.error?.message);
 const pool=[...(s.data||[]).map(q=>({...q,option_one:null as string|null,option_two:null as string|null})),...(p.data||[]).filter(q=>['would_you_rather','never_have_i_ever','how_many_shots'].includes(q.type))];
 const order=Array.from({length:turns},()=>shuffle(players)).flat();
 const used=new Set<string>();
 const plan=order.map(subject=>{
  const others=shuffle(players.filter(p=>p.id!==subject.id));
  const candidates=shuffle(pool).filter(q=>!used.has(q.id));
  for(const q of candidates){
   const replace=createPlayerTokenReplacer(others);
   const prompt=replace(q.prompt);
   const options=q.type==='yes_no'?['Yes','No']:q.type==='player_choice'?[others[0].name,others[1].name]:q.type==='never_have_i_ever'?['I Have','I Have Never']:q.type==='would_you_rather'?[replace(q.option_one||''),replace(q.option_two||'')]:[];
   if(q.type!=='how_many_shots'&&(!options[0]||!options[1]||options[0]===options[1]))continue;
   used.add(q.id); return {subject:subject.id,prompt,type:q.type,options};
  }
  throw new Error('Not enough compatible questions. Choose fewer turns.');
 });
 const {error}=await supabase.rpc('spot_start',{rid,plan,turns,uncovered:forceUncovered ? Array.from({length:plan.length},(_,i)=>i+1) : makeUncoveredRounds(plan.length,frequency,anonymous),frequency,anonymous});
 if(error)throw new Error(error.message);
}
