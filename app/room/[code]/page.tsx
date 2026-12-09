"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Gamepad2, Users } from "lucide-react";
import { useRoomSync } from "@/lib/use-room-sync";
import ConnectionStatus from "@/components/ConnectionStatus";
import { supabase } from "@/lib/supabase";
import { changeRoomMembership } from "@/lib/room-membership";
import type { Player } from "@/lib/types";
import UncoveredLogo from "@/components/UncoveredLogo";
import LobbyTrophies from "@/components/LobbyTrophies";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useRoomAvatarUrls } from "@/lib/use-room-avatar-urls";

type AvailableGame = "spicy" | "party" | "truth_or_dare" | "fool_me_once" | "paranoia";

function getGamePath(game: AvailableGame) {
  if (game === "truth_or_dare") return "truth-or-dare";
  if (game === "fool_me_once") return "fool-me-once";
  if (game === "paranoia") return "paranoia";
  return game;
}

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = params.code;
  const playerName = searchParams.get("name") || "Player";
  const playerId = searchParams.get("playerId");

  const [roomId, setRoomId] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const avatarUrls = useRoomAvatarUrls(roomId, players);
  const [error, setError] = useState("");
  const [isLeaving, setIsLeaving] = useState(false);
  const leavingRef = useRef(false);

  function redirectIfRemoved(currentPlayers: Player[]) {
    if (playerId && !currentPlayers.some((player) => player.id === playerId)) {
      if (!leavingRef.current) {
        leavingRef.current = true;
        router.replace("/");
      }
      return true;
    }
    return false;
  }

  async function leaveGame() {
    if (isLeaving) return;
    if (!playerId) {
      router.push("/");
      return;
    }

    setError("");
    setIsLeaving(true);
    try {
      if (!roomId) throw new Error("Room is still loading.");
      await changeRoomMembership("leave", roomId, playerId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not leave room.");
      setIsLeaving(false);
      return;
    }

    router.push("/");
  }

  const sync = useRoomSync(code, async (snapshot) => {
    const { data, error: playersError } = await supabase.from("players")
      .select("id, room_id, name, score, created_at, photo_path, trophy_count")
      .eq("room_id", snapshot.id).order("created_at", { ascending: true });
    if (playersError) throw new Error(playersError.message);
    const currentPlayers = data || [];
    if (redirectIfRemoved(currentPlayers)) return;
    setRoomId(snapshot.id);
    setPlayers(currentPlayers);
    setError("");
    const game = snapshot.selected_game as AvailableGame | null;
    if (snapshot.game_started && game && ["spicy", "party", "truth_or_dare", "fool_me_once", "paranoia"].includes(game)) {
      router.replace(`/game/${getGamePath(game)}/${code}?name=${encodeURIComponent(playerName)}&playerId=${playerId || ""}`);
    }
  });

  useEffect(() => {
    if (!roomId) return;

    async function refreshPlayers() {
      const { data, error: refreshError } = await supabase
        .from("players")
        .select("id, room_id, name, score, created_at, photo_path, trophy_count")
        .eq("room_id", roomId)
        .order("created_at", { ascending: true });

      if (refreshError) {
        setError(refreshError.message);
        return;
      }
      const currentPlayers = data || [];
      if (redirectIfRemoved(currentPlayers)) return;
      setPlayers(currentPlayers);
    }

    const channel = supabase
      .channel(`player-room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` },
        refreshPlayers
      )
      .subscribe(state => { if (state === "SUBSCRIBED") void refreshPlayers(); });

    // Also check when the tab becomes active again, in case a phone
    // missed a realtime event while the browser was suspended.
    function onFocus() { void refreshPlayers(); }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    void refreshPlayers();

    const rosterTimer = window.setInterval(() => { if (document.visibilityState === "visible") void refreshPlayers(); }, 15000);
    return () => {
      window.clearInterval(rosterTimer);
      supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [roomId, playerId, router]);




  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-sky-300 dark:from-slate-950 via-sky-200 dark:via-slate-900 to-cyan-100 dark:to-indigo-950 px-6 pt-2 pb-6">
      <div className="absolute left-10 top-20 h-32 w-32 rounded-full bg-white/20 dark:bg-white/10 blur-2xl" />
      <div className="absolute bottom-10 right-10 h-40 w-40 rounded-full bg-cyan-200/30 blur-3xl" />

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col gap-6">
        <header className="text-center">
          <UncoveredLogo />
          <ConnectionStatus {...sync} error={error} />

          <p className="mt-4 text-lg font-semibold text-sky-700 dark:text-sky-300">Waiting Room</p>
        </header>

        <section className="rounded-[36px] border border-white/50 dark:border-slate-600/60 bg-white/70 dark:bg-slate-900/85 p-6 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-r from-blue-500 to-sky-400 shadow-lg">
              <PlayerAvatar name={playerName} src={avatarUrls[playerId || ""]} size="md" />
            </div>
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-sky-500 dark:text-sky-300">You Joined As</p>
              <h2 className="text-3xl font-black text-slate-800 dark:text-slate-100">{playerName}</h2>
            </div>
          </div>

          <div className="mt-6 rounded-3xl bg-white dark:bg-slate-800 p-5 text-center shadow-md">
            <p className="text-sm font-bold uppercase tracking-wide text-sky-500 dark:text-sky-300">Room Code</p>
            <p className="mt-2 text-5xl font-black tracking-widest text-blue-500">{code}</p>
          </div>

          <div className="mt-6 rounded-3xl bg-white dark:bg-slate-800 p-5 shadow-md">
            <div className="mb-4 flex items-center gap-3">
              <Users className="h-6 w-6 text-emerald-400" />
              <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">Players Joined</h3>
            </div>

            <div className="space-y-3">
              {players.map((player) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl px-4 py-3 ${
                    player.id === playerId
                      ? "bg-blue-50 dark:bg-blue-950/70 ring-2 ring-blue-200 dark:ring-blue-700"
                      : "bg-sky-50 dark:bg-slate-800/80"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <PlayerAvatar name={player.name} src={avatarUrls[player.id]} size="sm" />
                    <div className="min-w-0 flex-1">
                        <p className="break-words font-bold text-slate-700 dark:text-slate-200">{player.name}</p>
                        <LobbyTrophies count={player.trophy_count ?? 0} />
                      </div>
                  </div>

                  {player.id === playerId && (
                    <span className="rounded-full bg-blue-100 dark:bg-blue-950 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">
                      You
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-3xl bg-gradient-to-r from-blue-500 to-sky-400 p-5 text-center shadow-lg">
            <div className="flex items-center justify-center gap-3">
              <Gamepad2 className="h-6 w-6 text-white" />
              <p className="text-xl font-black text-white">Waiting for the host to start...</p>
            </div>
          </div>

          <button
            type="button"
            onClick={leaveGame}
            disabled={isLeaving}
            className={`mt-4 w-full rounded-3xl py-4 text-xl font-bold text-white shadow-lg transition disabled:cursor-not-allowed ${
              isLeaving
                ? "scale-[1.02] bg-red-700 ring-4 ring-red-200 dark:ring-red-900"
                : "bg-red-400 hover:scale-[1.02] hover:bg-red-500"
            }`}
          >
            {isLeaving ? "Leaving..." : "Leave Game"}
          </button>

          {error && <p className="mt-4 text-center font-medium text-red-500">{error}</p>}
        </section>
      </div>
    </main>
  );
}
