"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Gamepad2, Users, Flame, PartyPopper, Sparkles, Ghost, Target, Spade, Forward, HeartHandshake, X } from "lucide-react";
import { useRoomSync } from "@/lib/use-room-sync";
import ConnectionStatus from "@/components/ConnectionStatus";
import { supabase } from "@/lib/supabase";
import { changeRoomMembership } from "@/lib/room-membership";
import type { Player } from "@/lib/types";
import LobbyTrophies from "@/components/LobbyTrophies";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useRoomAvatarUrls } from "@/lib/use-room-avatar-urls";

type AvailableGame = "spicy" | "party" | "truth_or_dare" | "fool_me_once" | "paranoia" | "on_the_spot" | "busted" | "wheel_of_secrets" | "red_or_black" | "undercover" | "pass_that" | "trust_fall";

function getGamePath(game: AvailableGame) {
  if (game === "trust_fall") return "trust-fall";
  if (game === "pass_that") return "pass-that";
  if (game === "red_or_black") return "red-or-black";
  if (game === "wheel_of_secrets") return "wheel-of-secrets";
  if (game === "truth_or_dare") return "truth-or-dare";
  if (game === "fool_me_once") return "fool-me-once";
  if (game === "on_the_spot") return "on-the-spot";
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
  const [selectedGame, setSelectedGame] = useState<AvailableGame>("spicy");
  const gameDisplay = { trust_fall:{name:"Trust Fall",icon:HeartHandshake}, pass_that:{name:"Pass That!",icon:Forward}, undercover:{name:"Undercover",icon:Ghost}, red_or_black: {name:"Red or Black",icon:Spade}, wheel_of_secrets: { name: "Wheel of Secrets", icon: Target }, busted: { name: "Busted", icon: Spade }, on_the_spot: { name: "On the Spot", icon: Target }, spicy: { name: "Spicy", icon: Flame }, party: { name: "Party Mode", icon: PartyPopper }, truth_or_dare: { name: "Truth or Dare", icon: Sparkles }, paranoia: { name: "Paranoia", icon: Ghost }, fool_me_once: { name: "Fool Me Once", icon: Gamepad2 } };
  const currentGame = gameDisplay[selectedGame];
  const CurrentGameIcon = currentGame.icon;
  const [error, setError] = useState("");
  const [isLeaving, setIsLeaving] = useState(false);
  const leavingRef = useRef(false);
  const quitRef = useRef<HTMLDialogElement>(null);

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
    if (!snapshot.game_started) setSelectedGame(game && Object.prototype.hasOwnProperty.call(gameDisplay, game) ? game : "spicy");
    if (snapshot.game_started && game && ["spicy", "party", "truth_or_dare", "fool_me_once", "paranoia", "on_the_spot", "busted", "wheel_of_secrets", "red_or_black", "undercover", "pass_that", "trust_fall"].includes(game)) {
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
    <main className="relative h-dvh overflow-hidden bg-gradient-to-br from-sky-300 dark:from-slate-950 via-sky-200 dark:via-slate-900 to-cyan-100 dark:to-indigo-950 px-3 pt-3 pb-2 sm:px-6">
      <div className="absolute left-10 top-20 h-32 w-32 rounded-full bg-white/20 dark:bg-white/10 blur-2xl" />
      <div className="absolute bottom-10 right-10 h-40 w-40 rounded-full bg-cyan-200/30 blur-3xl" />

      <div className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-3">
        <header className="relative shrink-0 text-center">
          <button type="button" aria-label="Leave game" disabled={isLeaving || !roomId} onClick={() => quitRef.current?.showModal()} className="absolute left-2 top-2 z-10 rounded-xl bg-red-100 p-3 text-red-600 disabled:opacity-50 dark:bg-red-950 dark:text-red-300"><X className="h-5 w-5" /></button>
          <div className="rounded-3xl bg-white p-3 shadow-md dark:bg-slate-800">
            <p className="text-sm font-bold uppercase tracking-wide text-sky-600 dark:text-sky-300">Room Code</p>
            <p className="mt-1 text-4xl font-black tracking-widest text-blue-500 dark:text-blue-400">{code}</p>
          </div>
          <ConnectionStatus {...sync} error={error} />
          <p className="mt-1 text-sm font-semibold text-sky-700 dark:text-sky-300">Waiting Room</p>
        </header>

        <section className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex min-h-0 flex-1 flex-col rounded-3xl bg-white/70 p-2 shadow-xl dark:bg-slate-900/85">
            <div className="flex min-h-0 flex-1 flex-col rounded-2xl bg-white p-3 dark:bg-slate-800">
            <div className="mb-2 flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-violet-100 px-3 py-3 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200">
                <CurrentGameIcon className="h-6 w-6 shrink-0" />
                <h2 className="text-xl font-black">{currentGame.name}</h2>
              </div>
              <div className="mb-2 flex shrink-0 items-center gap-3">
              <Users className="h-6 w-6 text-emerald-400" />
              <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">Players Joined ({players.length})</h3>
            </div>

            <div className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto overscroll-contain p-1">
              {players.map((player) => (
                <div key={player.id} className={`relative flex min-w-0 flex-col items-center rounded-2xl px-2 pb-2 pt-8 text-center ${
                  player.id === playerId
                    ? "bg-blue-50 ring-2 ring-blue-200 dark:bg-blue-950/70 dark:ring-blue-700"
                    : "bg-sky-50 dark:bg-slate-700/60"
                }`}>
                  <PlayerAvatar name={player.name} src={avatarUrls[player.id]} size="md" />
                  <p className="mt-2 w-full break-words [overflow-wrap:anywhere] font-bold leading-tight text-slate-700 dark:text-slate-100">{player.name}</p>
                  <div className="mt-1 flex min-h-6 flex-1 items-end justify-center">
                    <LobbyTrophies count={player.trophy_count ?? 0} />
                  </div>
                  {player.id === playerId && (
                    <span className="absolute right-2 top-2 rounded-full bg-blue-100 px-2 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">You</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          </div>
          <div className="shrink-0 rounded-2xl bg-white/80 p-2 dark:bg-slate-900/85">
            <div className="flex items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-blue-500 to-sky-400 px-3 py-3 text-center shadow-lg">
              <Gamepad2 className="h-6 w-6 shrink-0 text-white" />
              <p className="text-lg font-black text-white">Waiting for the host to start...</p>
            </div>
            {error && <p role="alert" className="mt-1 text-center text-sm text-red-600 dark:text-red-300">{error}</p>}
          </div>
        </section>
      </div>
      <dialog ref={quitRef} aria-labelledby="leave-title" className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl bg-white p-6 text-center text-slate-800 shadow-2xl backdrop:bg-black/60 dark:bg-slate-800 dark:text-slate-100" onCancel={event => { if (isLeaving) event.preventDefault(); }}>
        <h2 id="leave-title" className="text-xl font-black">Are you sure you want to quit this game?</h2>
        <p className="mt-2 text-sm">You will leave the room and lose your collected trophies. Everyone else can keep playing.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" disabled={isLeaving} onClick={() => quitRef.current?.close()} className="rounded-xl bg-slate-100 p-3 font-bold dark:bg-slate-700">No</button>
          <button type="button" disabled={isLeaving} onClick={() => void leaveGame()} className="rounded-xl bg-red-500 p-3 font-bold text-white disabled:opacity-50">{isLeaving ? "Leaving..." : "Yes"}</button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
      </dialog>
    </main>
  );
}
