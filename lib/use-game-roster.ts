"use client";
import {useEffect,useState} from 'react';
import {supabase} from '@/lib/supabase';
import type {Player} from '@/lib/types';

// Room revisions are frequent during submissions. Roster reads must not block
// applying the room snapshot or restart input controls on every answer.
export function useGameRoster(roomId:string) {
  const [roster,setRoster]=useState<{id:string;players:Player[]}>({id:'',players:[]});
  useEffect(()=>{
    if(!roomId)return;
    let disposed=false,running=false,pending=false;
    async function refresh(){
      if(disposed)return;
      if(running){pending=true;return;}
      running=true;
      try{do{
        pending=false;
        const {data,error}=await supabase.from('players').select('id,room_id,name,score,photo_path,created_at,trophy_count').eq('room_id',roomId).order('created_at',{ascending:true});
        if(!disposed&&!error)setRoster({id:roomId,players:data||[]});
      }while(pending&&!disposed);}catch{ /* Keep the last roster; polling/realtime will retry. */ }finally{running=false;}
    }
    const channel=supabase.channel(`game-roster-${roomId}-${Math.random().toString(36).slice(2)}`).on('postgres_changes',{event:'*',schema:'public',table:'players',filter:`room_id=eq.${roomId}`},()=>void refresh()).subscribe(status=>{if(status==='SUBSCRIBED')void refresh();});
    void refresh();const timer=window.setInterval(()=>void refresh(),15000);
    return()=>{disposed=true;window.clearInterval(timer);void supabase.removeChannel(channel);};
  },[roomId]);
  return roster.id===roomId?roster.players:[];
}
