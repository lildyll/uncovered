"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Room } from "@/lib/types";

function delay(speed: string) {
  if (speed === "instant") return 0;
  if (speed === "simultaneous") return 2000;
  if (speed === "slow") return 5000 + Math.random()*7000;
  return 800 + Math.random()*3200;
}

export default function TestBotControls({ room, isHost }: { room: Room; isHost: boolean }) {
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const active = Boolean(isHost && room.is_test_room && room.game_started && room.game_phase === "question" && room.test_game_session);
  const phase = room.selected_game === "on_the_spot" ? room.spot_state?.phase || "" : "question";
  const subject = room.spot_state?.subject;
  const botKey = (room.test_bot_ids || []).filter(id => room.selected_game !== "on_the_spot" || (phase === "answer" ? id === subject : phase === "guess" && id !== subject)).join(",");
  const speed = room.test_config?.speed || "random";
  const rid = room.id, session = room.test_game_session, round = room.current_round;

  useEffect(() => {
    if (!active || paused || !session || !botKey) return;
    let disposed = false;
    const due = new Map(botKey.split(",").map(id => [id, Date.now() + delay(speed)]));
    const inFlight = new Set<string>();
    const attempts = new Map<string, number>();
    function tick() {
      if (disposed || document.visibilityState !== "visible") return;
      for (const [id, at] of due) {
        if (at > Date.now() || inFlight.has(id)) continue;
        inFlight.add(id);
        void (async () => {
          try {
            const { data, error: failure } = await supabase.rpc("test_submit_bot", {
              p_room: rid, p_session: session, p_round: round, p_phase: phase, p_bot: id,
            });
            if (disposed) return;
            if (failure) throw new Error(failure.message);
            if (data === true) due.delete(id);
            else due.set(id, Date.now()+1500); // Forced outcome waits for host's vote.
          } catch (caught) {
            if (disposed) return;
            const count = (attempts.get(id)||0)+1;
            attempts.set(id,count);
            if (count >= 3) {
              due.delete(id);
              setError(caught instanceof Error ? caught.message : "Bot submission failed.");
            } else due.set(id,Date.now()+1000*count);
          } finally { inFlight.delete(id); }
        })();
      }
    }
    const timer = window.setInterval(tick, 150);
    tick();
    return () => { disposed = true; window.clearInterval(timer); };
  }, [active, paused, rid, session, round, phase, botKey, speed, retry]);

  if (!isHost || !room.is_test_room) return null;
  return <div className="mb-1 shrink-0 text-center">
    <div className="flex items-center justify-center gap-2 text-xs font-black text-amber-800 dark:text-amber-200">
      <span>TEST ROOM · {room.test_bot_ids?.length || 0} bots</span>
      <button type="button" className="rounded-lg bg-amber-100 px-2 py-1 dark:bg-amber-950" onClick={()=>setPaused(p=>!p)}>{paused?"Resume bots":"Pause bots"}</button>
    </div>
    {error && <p role="alert" className="text-xs text-red-600 dark:text-red-300">{error} <button type="button" className="underline" onClick={()=>{setError("");setRetry(n=>n+1);}}>Retry</button></p>}
  </div>;
}
