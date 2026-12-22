"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Room } from "@/lib/types";

// Realtime notifications are hints. Serialize authoritative reads and application.
export function useRoomSync(code: string, apply: (room: Room) => Promise<void>, safetyPollMs = 15000) {
  const callback = useRef(apply);
  useEffect(() => { callback.current = apply; }, [apply]);
  const [status, setStatus] = useState<"loading" | "connected" | "reconnecting">("loading");
  const [message, setMessage] = useState("");
  const retry = useRef<() => void>(() => {});
  useEffect(() => {
    let disposed = false, running = false, pending = false;
    let last = "", roomId = "", failures = 0;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(request, Math.min(15000, 1000 * 2 ** Math.min(failures, 4)));
    };
    function request() {
      if (disposed) return;
      pending = true;
      if (!running) void drain();
    }
    async function drain() {
      running = true;
      try {
        while (pending && !disposed) {
          pending = false;
          const { data, error } = await supabase.from("rooms").select("*").eq("code", code.toUpperCase()).maybeSingle<Room>();
          if (disposed) return;
          if (!error && !data && roomId) { window.location.replace("/"); return; }
          if (error || !data) throw new Error(error?.message || "Room unavailable. Check the room code or return home.");
          if (channel && roomId !== data.id) { window.location.replace("/"); return; }
          if (!channel) {
            roomId = data.id;
            channel = supabase.channel(`sync-${roomId}-${Math.random().toString(36).slice(2)}`)
              .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, request)
              .subscribe(state => {
                if (disposed) return;

                if (state === "SUBSCRIBED") {
                  request();
                } else if (
                  state === "CHANNEL_ERROR" ||
                  state === "TIMED_OUT" ||
                  state === "CLOSED"
                ) {
                  // Attempt silent recovery first.
                  // Only display a connection warning if the request fails.
                  request();
                }
              });
          }
          // Stable top-level ordering avoids duplicate application after reconnect.
          const key = JSON.stringify(Object.keys(data).sort().map(k => [k, data[k as keyof Room]]));
          if (key !== last) {
            await callback.current(data);
            if (disposed) return;
            last = key;
          }
          failures = 0; setMessage(""); setStatus("connected");
        }
      } catch (e) {
        if (!disposed) { failures++; setStatus("reconnecting"); setMessage(e instanceof Error ? e.message : "Connection failed"); schedule(); }
      } finally { running = false; }
    }
    const wake = () => { if (document.visibilityState === "visible") request(); };
    const offline = () => { setStatus("reconnecting"); setMessage("Internet connection lost."); };
    retry.current = request;
    window.addEventListener("online", wake); window.addEventListener("focus", wake);
    window.addEventListener("offline", offline); document.addEventListener("visibilitychange", wake);
    // Low-frequency safety net; identical snapshots never reset gameplay.
    const interval = window.setInterval(wake, safetyPollMs);
    request();
    return () => { disposed = true; window.clearTimeout(timer); window.clearInterval(interval);
      if (channel) void supabase.removeChannel(channel);
      window.removeEventListener("online", wake); window.removeEventListener("focus", wake);
      window.removeEventListener("offline", offline); document.removeEventListener("visibilitychange", wake);
    };
  }, [code, safetyPollMs]);
  return { status, message, reconnect: () => retry.current() };
}
