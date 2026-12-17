import { supabase } from '@/lib/supabase';
export type WheelEntry = {id:string; kind:string; weight:number};
export type WheelState = {session:string; dealer?:string; rev:number; phase:'setup'|'answer'|'ready'|'spin'|'choice'|'results'; roster:string[]; submitted:string[]; total:number; per:number; entries:WheelEntry[]; landed?:string; chooser?:string; spinAt?:number; revealed?:{playerId:string;answer:string}[]};
export async function startWheel(rid:string, per:number){const {error}=await supabase.rpc('wheel_action',{rid,cmd:'start',per});if(error)throw new Error(error.message);}
