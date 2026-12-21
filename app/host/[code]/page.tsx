"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Flame,
  Gamepad2,
  ChevronDown,
  PartyPopper,
  Sparkles,
  Trophy,
  Users,
  Ghost, Target, Spade, Clover, Forward, HeartHandshake,
  X,
} from "lucide-react";
import { useRoomSync } from "@/lib/use-room-sync";
import ConnectionStatus from "@/components/ConnectionStatus";
import { supabase } from "@/lib/supabase";
import { changeRoomMembership } from "@/lib/room-membership";
import {
  createNextSpicyQuestion,
  generateUncoveredRounds,
  SPICY_TOTAL_ROUNDS,
} from "@/lib/spicy";
import {
  createNextPartyQuestion,
  generatePartyTypeOrder,
  PARTY_TOTAL_ROUNDS,
} from "@/lib/party";
import { createFoolMeOnceGame } from "@/lib/fool-me-once";
import { createParanoiaGame } from "@/lib/paranoia";
import type { Player, TestConfig } from "@/lib/types";
import { makeUncoveredRounds, type UncoveredFrequency } from "@/lib/game-settings";
import LobbyTrophies from "@/components/LobbyTrophies";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useRoomAvatarUrls } from "@/lib/use-room-avatar-urls";

import { startSpot } from "@/lib/on-the-spot";

import { startWheel } from "@/lib/wheel-of-secrets";
import { startBusted } from "@/lib/busted";
import { startRedBlack } from "@/lib/red-or-black";
import {startUndercover} from "@/lib/undercover";
import {startPassThat} from "@/lib/pass-that";
import {startTrustFall} from "@/lib/trust-fall";
const games = [
  {id:"trust_fall",name:"Trust Fall",description:"Trust your friends or protect your secrets. Will they catch you?",icon:HeartHandshake},
  {id:"pass_that",name:"Pass That!",description:"Answer it or pass it clockwise. Take the heat!",icon:Forward},
  {id:"undercover",name:"Undercover",description:"Different question. Same answers. Find the imposter.",icon:Ghost},
  { id: "red_or_black", name: "Red or Black", description: "Pick a side. Hope you are right.", icon: Clover },
  { id: "wheel_of_secrets", name: "Wheel of Secrets", description: "Give it a spin. Hope it is not you.", icon: Target },
  { id: "busted", name: "Busted", description: "Beat the dealer. Keep your secrets.", icon: Spade },
  {
    id: "spicy",
    name: "Spicy",
    description: "Wild questions and awkward answers.",
    icon: Flame,
  },
  {
    id: "party",
    name: "Party Mode",
    description: "Would You Rather, Never Have I Ever, and more.",
    icon: PartyPopper,
  },
  {
    id: "truth_or_dare",
    name: "Truth or Dare",
    description: "Write truths, dares, and questions for the group.",
    icon: Sparkles,
  },
  /*{
    id: "fool_me_once",
    name: "Fool Me Once",
    description: "Tell the truth, write convincing bluffs, and fool your friends.",
    icon: Trophy,
  },*/
  {
    id: "paranoia",
    name: "Paranoia",
    description: "Answer secret questions and discover which ones get revealed.",
    icon: Ghost,
  },
  { id: "on_the_spot", name: "On the Spot", description: "Guess what your friends really answered.", icon: Target },
] as const;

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

export default function HostPage() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = params.code;
  const hostName = searchParams.get("name") || "Host";
  const playerId = searchParams.get("playerId");

  const [testConfig, setTestConfig] = useState<TestConfig | null>(null);
  const [roomId, setRoomId] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const avatarUrls = useRoomAvatarUrls(roomId, players);
  const [aftershock, setAftershock] = useState(true);
  const [totalRounds, setTotalRounds] = useState(20);
  const [frequency, setFrequency] = useState<UncoveredFrequency>("normal");
  const [anonymousOnly, setAnonymousOnly] = useState(false);
  const [selectedGame, setSelectedGame] = useState<AvailableGame>("spicy");
  const restoredRoomRef = useRef("");
  const pickerRef = useRef<HTMLDialogElement>(null);
  const quitRef = useRef<HTMLDialogElement>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [error, setError] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [kickingPlayerId, setKickingPlayerId] = useState<string | null>(null);

  const [redRounds,setRedRounds] = useState(15);
  const [bustedRounds, setBustedRounds] = useState(5);
  const [passPer, setPassPer] = useState(2);
  const [trustPer, setTrustPer] = useState(2);
  const [wheelPer, setWheelPer] = useState(1);
  const [spotTurns, setSpotTurns] = useState(1);
  const canStart = players.length >= (["on_the_spot", "wheel_of_secrets", "undercover", "pass_that", "trust_fall"].includes(selectedGame) ? 3 : 2);
  const currentGame = games.find(game => game.id === selectedGame) || games[0];
  const CurrentGameIcon = currentGame.icon;

  async function selectGame(game: AvailableGame) {
    if (!roomId || isSelecting || isStarting || isEnding) return;
    if (testConfig && !["spicy", "party", "on_the_spot", "busted", "wheel_of_secrets", "red_or_black", "undercover", "pass_that", "trust_fall"].includes(game)) return;
    setIsSelecting(true);
    setError("");
    try {
      const { data, error } = await supabase.from("rooms")
        .update({ selected_game: game })
        .eq("id", roomId).eq("game_started", false).eq("game_phase", "lobby")
        .select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) throw new Error("Room is no longer in the lobby.");
      setSelectedGame(game);
      pickerRef.current?.close();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not select game.");
    } finally {
      setIsSelecting(false);
    }
  }

  async function kickPlayer(player: Player) {
    if (!roomId || !playerId || player.id === playerId || kickingPlayerId) return;

    if (!window.confirm(`Remove ${player.name} from the lobby?`)) return;

    setError("");
    setKickingPlayerId(player.id);

    try {
      await changeRoomMembership("kick", roomId, player.id);

      setPlayers((current) => current.filter((entry) => entry.id !== player.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove player.");
    } finally {
      setKickingPlayerId(null);
    }
  }

  async function endGame() {
    if (!roomId || isEnding || isStarting || isSelecting) return;

    setError("");
    setIsEnding(true);
    try {
      await changeRoomMembership("close", roomId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not close room.");
      setIsEnding(false);
      quitRef.current?.close();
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
    
    setTestConfig(snapshot.is_test_room ? snapshot.test_config || null : null);
    setRoomId(snapshot.id);
    setPlayers(currentPlayers);
    setError("");
    // Restore saved preferences once per room, not on every realtime update.
    if (!snapshot.game_started && restoredRoomRef.current !== snapshot.id) {
      restoredRoomRef.current = snapshot.id;
      const savedRounds = snapshot.game_total_rounds;
      setTotalRounds(typeof savedRounds === "number" && [5, 10, 15, 20].includes(savedRounds) ? savedRounds : 20);
      const savedFrequency = snapshot.game_uncovered_frequency;
      setFrequency(savedFrequency === "low" || savedFrequency === "chaos" ? savedFrequency : "normal");
      setAnonymousOnly(snapshot.game_anonymous_only ?? false);
      setAftershock(snapshot.paranoia_aftershock_enabled ?? true);
      setSpotTurns(snapshot.spot_turns ?? 1);
      setTrustPer(snapshot.is_test_room ? snapshot.spot_turns ?? 2 : snapshot.trust_fall_per ?? 2);
      setPassPer(snapshot.pass_that_per ?? (snapshot.is_test_room ? snapshot.spot_turns ?? 2 : 2));
      setWheelPer(snapshot.is_test_room ? snapshot.spot_turns ?? 1 : snapshot.wheel_per ?? 1);
      setRedRounds(snapshot.is_test_room ? snapshot.game_total_rounds ?? 15 : snapshot.red_black_rounds ?? 15);
      setBustedRounds(snapshot.busted_rounds ?? 5);
    }
    const game = snapshot.selected_game as AvailableGame | null;
    if (!snapshot.game_started) setSelectedGame(games.some(entry => entry.id === game) && game ? game : "spicy");
    if (snapshot.game_started && game && ["spicy", "party", "truth_or_dare", "fool_me_once", "paranoia", "on_the_spot", "busted", "wheel_of_secrets", "red_or_black", "undercover", "pass_that", "trust_fall"].includes(game)) {
      router.replace(`/game/${getGamePath(game)}/${code}?name=${encodeURIComponent(hostName)}&playerId=${playerId || ""}&host=true`);
    }
  });

  useEffect(() => {
    if (!roomId) return;

    async function refreshPlayers() {
      const { data, error: playerError } = await supabase
        .from("players")
        .select("id, room_id, name, score, created_at, photo_path, trophy_count")
        .eq("room_id", roomId)
        .order("created_at", { ascending: true });

      if (playerError) {
        setError(playerError.message);
        return;
      }

      setPlayers(data || []);
    }

    const channel = supabase
      .channel(`host-room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` },
        refreshPlayers
      )
      .subscribe(state => { if (state === "SUBSCRIBED") void refreshPlayers(); });

    const rosterTimer = window.setInterval(() => { if (document.visibilityState === "visible") void refreshPlayers(); }, 15000);
    return () => {
      window.clearInterval(rosterTimer);
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  async function startGame() {
    if (!canStart || !roomId || isStarting || isSelecting || isEnding) return;

    setError("");
    setIsStarting(true);

    try {
      const effectiveAnonymous = testConfig?.reveal === "anonymous" || (testConfig?.reveal !== "uncovered" && anonymousOnly);
      const revealRounds = (total: number) => testConfig?.reveal === "uncovered"
        ? Array.from({length: total}, (_, i) => i + 1)
        : makeUncoveredRounds(total, frequency, effectiveAnonymous);
      if (selectedGame === "trust_fall") await startTrustFall(roomId,trustPer);
      if (selectedGame === "pass_that") await startPassThat(roomId,passPer);
      if (selectedGame === "undercover") await startUndercover(roomId,players);
      if (selectedGame === "red_or_black") await startRedBlack(roomId, players, redRounds);
      if (selectedGame === "wheel_of_secrets") await startWheel(roomId, wheelPer);
      if (selectedGame === "busted") await startBusted(roomId, players, bustedRounds);
      if (selectedGame === "on_the_spot") await startSpot(roomId, players, spotTurns, frequency, effectiveAnonymous, testConfig?.reveal === "uncovered");
      if (selectedGame === "spicy") {
        const uncoveredRounds = revealRounds(totalRounds);

        const { error: resetError } = await supabase
          .from("rooms")
          .update({
            selected_game: "spicy",
            game_started: false,
            game_phase: "lobby",
            used_spicy_question_ids: [],
            uncovered_rounds: uncoveredRounds,
            current_result_uncovered: false,
            game_total_rounds: totalRounds,
            game_uncovered_frequency: frequency,
            game_anonymous_only: effectiveAnonymous,
            trophy_phase: false,
            game_trophies: [],
          })
          .eq("id", roomId);

        if (resetError) throw new Error(resetError.message);
        await createNextSpicyQuestion(roomId, 1);
      }

      if (selectedGame === "party") {
        const uncoveredRounds = revealRounds(totalRounds);
        const forcedType = testConfig?.questionType;
        const partyTypeOrder = forcedType && forcedType !== "random"
          ? Array.from({length: totalRounds}, () => forcedType)
          : generatePartyTypeOrder(totalRounds);

        const { error: resetError } = await supabase
          .from("rooms")
          .update({
            selected_game: "party",
            game_started: false,
            game_phase: "lobby",
            used_party_question_ids: [],
            uncovered_rounds: uncoveredRounds,
            party_question_type_order: partyTypeOrder,
            current_result_uncovered: false,
            game_total_rounds: totalRounds,
            game_uncovered_frequency: frequency,
            game_anonymous_only: effectiveAnonymous,
            trophy_phase: false,
            game_trophies: [],
          })
          .eq("id", roomId);

        if (resetError) throw new Error(resetError.message);
        await createNextPartyQuestion(roomId, 1);
      }

      if (selectedGame === "truth_or_dare") {
        const { error: clearError } = await supabase
          .from("truth_or_dare_items")
          .delete()
          .eq("room_id", roomId);

        if (clearError) throw new Error(clearError.message);

        const { error: startError } = await supabase
          .from("rooms")
          .update({
            selected_game: "truth_or_dare",
            game_started: true,
            game_phase: "question",
            current_round: 0,
            current_question: null,
            current_question_type: null,
            option_one: null,
            option_two: null,
            truth_or_dare_stage: "truth",
            truth_or_dare_item_order: [],
            truth_or_dare_current_index: 0,
            truth_or_dare_current_item_id: null,
            truth_or_dare_reveal_item_ids: [],
          })
          .eq("id", roomId);

        if (startError) throw new Error(startError.message);
      }

      if (selectedGame === "fool_me_once") {
        await createFoolMeOnceGame(roomId, players);
      }

      if (selectedGame === "paranoia") {
        await createParanoiaGame(roomId, players, aftershock);
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not start the game."
      );
      setIsStarting(false);
    }
  }




  return (
    <main className="relative h-dvh overflow-hidden bg-gradient-to-br from-sky-300 dark:from-slate-950 via-sky-200 dark:via-slate-900 to-cyan-100 dark:to-indigo-950 px-3 pt-3 pb-2 sm:px-6">
      <div className="absolute left-10 top-20 h-32 w-32 rounded-full bg-white/20 dark:bg-white/10 blur-2xl" />
      <div className="absolute bottom-10 right-10 h-40 w-40 rounded-full bg-cyan-200/30 blur-3xl" />

      <div className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-3">
        <header className="relative shrink-0 text-center">
          <button type="button" aria-label="Quit game" disabled={isEnding || isStarting || isSelecting || !roomId} onClick={() => quitRef.current?.showModal()} className="absolute left-2 top-2 z-10 rounded-xl bg-red-100 p-3 text-red-600 disabled:opacity-50 dark:bg-red-950 dark:text-red-300"><X className="h-5 w-5" /></button>
          <div className="rounded-3xl bg-white p-3 shadow-md dark:bg-slate-800">
            <p className="text-sm font-bold uppercase tracking-wide text-sky-600 dark:text-sky-300">Room Code</p>
            <p className="mt-1 text-4xl font-black tracking-widest text-blue-500 dark:text-blue-400">{code}</p>
          </div>
          <ConnectionStatus {...sync} error={error} />
          <p className="mt-1 text-sm font-semibold text-sky-700 dark:text-sky-300">{testConfig ? "Test Lab · No game history" : "Host Lobby"}</p>
        </header>

        <section className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex min-h-0 flex-1 flex-col rounded-3xl bg-white/70 p-2 shadow-xl dark:bg-slate-900/85">
            <div className="flex min-h-0 flex-1 flex-col rounded-2xl bg-white p-3 dark:bg-slate-800">
              <button type="button" aria-label="Choose a game" disabled={isSelecting || isStarting || isEnding || !roomId} onClick={() => pickerRef.current?.showModal()} className="mb-2 flex w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-violet-100 px-3 py-3 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200 disabled:opacity-60">
                <CurrentGameIcon className="h-6 w-6 shrink-0" />
                <span className="text-xl font-black">{currentGame.name}</span><ChevronDown className="h-5 w-5" />
              </button>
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
                    {player.id === playerId ? (
                      <span className="absolute right-2 top-2 rounded-full bg-yellow-100 px-2 py-1 text-xs font-bold text-yellow-700 dark:bg-amber-950 dark:text-yellow-300">Host</span>
                    ) : (
                      <button type="button" aria-label={`Kick ${player.name}`} title={`Remove ${player.name}`} onClick={() => kickPlayer(player)} disabled={Boolean(kickingPlayerId) || isStarting} className="absolute right-2 top-2 rounded-xl bg-red-100 p-2 text-red-600 transition hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-red-950 dark:text-red-300">
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="shrink-0 rounded-2xl bg-white/80 p-2 dark:bg-slate-900/85">
            {selectedGame === "trust_fall" && <div className="rounded-xl bg-white p-2 dark:bg-slate-800"><p className="text-sm font-black">Questions per player</p><div className="mt-2 grid grid-cols-3 gap-2">{[1,2,3].map(n=><button key={n} type="button" disabled={isStarting} aria-pressed={n===trustPer} onClick={()=>setTrustPer(n)} className={`rounded-xl py-2 font-black ${n===trustPer?"bg-sky-600 text-white":"bg-sky-100 text-sky-800 dark:bg-slate-700 dark:text-white"}`}>{n}</button>)}</div><p className="mt-1 text-xs font-semibold opacity-70">Trust or Protect · no scores</p></div>}
            {selectedGame === "pass_that" && <div className="rounded-xl bg-white p-2 dark:bg-slate-800"><p className="text-sm font-black">Questions per player</p><div className="mt-2 grid grid-cols-3 gap-2">{[1,2,3].map(n=><button key={n} type="button" disabled={isStarting} aria-pressed={n===passPer} onClick={()=>setPassPer(n)} className={`rounded-xl py-2 font-black ${n===passPer?"bg-fuchsia-600 text-white":"bg-fuchsia-100 text-fuchsia-800 dark:bg-slate-700 dark:text-white"}`}>{n}</button>)}</div><p className="mt-1 text-xs font-semibold opacity-70">3 passes each · no scores</p></div>}
            {selectedGame === "wheel_of_secrets" && <div><p className="font-black">Questions per player</p><div className="grid grid-cols-3 gap-2">{[1,2,3].map(n=><button key={n} onClick={()=>setWheelPer(n)} className={`rounded-xl p-2 font-black ${n===wheelPer?"bg-blue-500 text-white":"bg-slate-200 text-slate-800"}`}>{n}</button>)}</div></div>}
            {selectedGame === "red_or_black" && <div><p className="font-black">Rounds</p><div className="grid grid-cols-4 gap-2">{[5,10,15,20].map(n=><button key={n} onClick={()=>setRedRounds(n)} className={`rounded-xl p-2 font-black ${n===redRounds?"bg-blue-500 text-white":"bg-slate-200 text-slate-800"}`}>{n}</button>)}</div></div>}
            {selectedGame === "busted" && <div><p className="font-black">Hands</p><div className="grid grid-cols-4 gap-2">{[5,10,15,20].map(n=><button key={n} onClick={()=>setBustedRounds(n)} className={`rounded-xl p-2 font-black ${n===bustedRounds?"bg-blue-500 text-white":"bg-slate-200 text-slate-800"}`}>{n}</button>)}</div></div>}
            {selectedGame === "on_the_spot" && <div className="rounded-xl bg-white p-2 dark:bg-slate-800"><p className="text-sm font-black">Questions per player</p><div className="mt-2 grid grid-cols-3 gap-2">{[1,2,3].map(n => <button key={n} disabled={isStarting} onClick={()=>setSpotTurns(n)} className={`rounded-xl py-2 font-black ${spotTurns===n?"bg-blue-500 text-white":"bg-sky-100 text-blue-700 dark:bg-slate-700 dark:text-white"}`}>{n}</button>)}</div></div>}
            {(selectedGame === "spicy" || selectedGame === "party") && (
              <div className="rounded-xl bg-white p-2 dark:bg-slate-800">
                <p className="text-sm font-black text-slate-600 dark:text-slate-300">Rounds</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {[5, 10, 15, 20].map(n => <button key={n} type="button" disabled={isStarting} aria-pressed={totalRounds === n} onClick={() => setTotalRounds(n)} className={`rounded-xl py-2 font-black ${totalRounds === n ? "bg-blue-500 text-white" : "bg-sky-100 text-blue-700 dark:bg-slate-700 dark:text-slate-200"}`}>{n}</button>)}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={startGame}
              disabled={!canStart || isStarting || isSelecting || isEnding || sync.status !== "connected"}
              className={`mt-2 w-full rounded-2xl py-3 text-xl font-bold shadow-lg transition ${
                canStart && !isStarting && !isSelecting && !isEnding && sync.status === "connected"
                  ? "bg-gradient-to-r from-emerald-400 to-green-400 text-white hover:scale-[1.02]"
                  : "cursor-not-allowed bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-400"
              }`}
            >
              <span className="flex items-center justify-center gap-3">
                {isStarting ? "Starting..." : canStart ? "Start Game" : ["on_the_spot", "wheel_of_secrets", "undercover", "pass_that", "trust_fall"].includes(selectedGame) ? "Need 3 Players" : "Need 2 Players"}
                <ArrowRight className="h-6 w-6" />
              </span>
            </button>

            {error && <p role="alert" className="mt-1 text-center text-sm text-red-600 dark:text-red-300">{error}</p>}
          </div>
        </section>
      </div>
      <dialog ref={pickerRef} onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close();
      }} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-3xl bg-sky-50 p-4 text-slate-800 shadow-2xl backdrop:bg-black/60 dark:bg-slate-900 dark:text-slate-100">
            <div className="mb-4 flex items-center gap-3">
              <Gamepad2 className="h-7 w-7 text-violet-400" />
              <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100">Choose a Game</h2><button type="button" aria-label="Close game picker" onClick={() => pickerRef.current?.close()} className="ml-auto rounded-xl p-2"><X className="h-6 w-6" /></button>
            </div>
            <div className="space-y-4">
              {(["classic", "casino", "arcade"] as const).map(pack => {
                const casino=pack==="casino";
                const arcade=pack==="arcade";
                const packGames = games.filter(game =>
                  ((game.id === "undercover" || game.id === "pass_that" || game.id === "trust_fall") ? "arcade" : (game.id === "red_or_black" || game.id === "busted" || game.id === "wheel_of_secrets") ? "casino" : "classic") === pack &&
                  (!testConfig || ["spicy", "party", "on_the_spot", "busted", "wheel_of_secrets", "red_or_black", "undercover", "pass_that", "trust_fall"].includes(game.id))
                );
                const PackIcon = casino ? Spade : arcade ? Gamepad2 : PartyPopper;
                if (!packGames.length) return null;
                return (
                  <section key={pack} className={`rounded-3xl border p-3 ${casino ? "border-amber-300 bg-emerald-100 dark:border-amber-800 dark:bg-emerald-950" : arcade ? "border-fuchsia-300 bg-gradient-to-br from-purple-100 to-pink-100 dark:border-fuchsia-700 dark:from-purple-950 dark:to-fuchsia-950" : "border-sky-300 bg-gradient-to-br from-sky-100 to-blue-50 dark:border-blue-800 dark:from-blue-950 dark:to-sky-950"}`}>
                    <div className={`mb-3 flex items-center gap-2 ${casino ? "text-emerald-900 dark:text-amber-300" : arcade ? "text-fuchsia-800 dark:text-pink-200" : "text-blue-800 dark:text-sky-200"}`}>
                      <PackIcon className="h-6 w-6 shrink-0" />
                      <h3 className="text-xl font-black">{casino ? "Casino Pack" : arcade ? "Arcade Pack" : "Classic Pack"}</h3>
                      <span className="ml-auto text-xs font-bold opacity-75">{packGames.length} {packGames.length === 1 ? "game" : "games"}</span>
                    </div>
                    <p className={`-mt-1 mb-3 text-xs font-semibold ${casino ? "text-emerald-800 dark:text-emerald-200" : arcade ? "text-fuchsia-700 dark:text-pink-200" : "text-blue-700 dark:text-sky-200"}`}>{casino ? "Take a chance. Protect your secrets." : arcade ? "Outsmart, outplay, and outlast your friends." : "Party favorites and personal secrets."}</p>
                    <div className="grid auto-rows-fr grid-cols-2 gap-3">
                      {packGames.map(game => {
                        const Icon = game.icon;
                        const isSelected = selectedGame === game.id;
                        return (
                          <button key={game.id} type="button" aria-pressed={isSelected}
                            disabled={isSelecting || isStarting || isEnding || !roomId}
                            onClick={() => void selectGame(game.id)}
                            className={`flex min-h-36 min-w-0 flex-col rounded-2xl p-3 text-left shadow-md transition disabled:cursor-not-allowed sm:p-4 ${isSelected ? (casino ? "bg-gradient-to-r from-emerald-800 to-emerald-600 text-white ring-2 ring-amber-400" : arcade ? "bg-gradient-to-r from-purple-700 to-fuchsia-600 text-white ring-2 ring-pink-300" : "bg-gradient-to-r from-blue-600 to-sky-500 text-white ring-2 ring-blue-300") : "bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200"}`}>
                            <div className="flex items-center gap-2">
                              <Icon className={`h-8 w-8 shrink-0 ${isSelected ? (casino ? "text-amber-300" : "text-white") : (casino ? "text-emerald-700 dark:text-amber-300" : arcade ? "text-fuchsia-600 dark:text-pink-300" : "text-blue-500 dark:text-sky-300")}`} />
                              <h4 className="min-w-0 break-words text-lg font-black leading-tight sm:text-xl">{game.name}</h4>
                            </div>
                            <p className={`mt-2 text-sm font-medium leading-tight ${isSelected ? "text-white" : "text-slate-600 dark:text-slate-300"}`}>{game.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>

        {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
      </dialog>
      <dialog ref={quitRef} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-white p-6 text-center text-slate-800 shadow-2xl backdrop:bg-black/60 dark:bg-slate-800 dark:text-slate-100" onCancel={event => { if (isEnding) event.preventDefault(); }}>
        <h2 className="text-xl font-black">Are you sure you want to quit this game?</h2>
        <p className="mt-2 text-sm">This closes the room for everyone.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" disabled={isEnding} onClick={() => quitRef.current?.close()} className="rounded-xl bg-slate-100 p-3 font-bold dark:bg-slate-700">No</button>
          <button type="button" disabled={isEnding} onClick={() => void endGame()} className="rounded-xl bg-red-500 p-3 font-bold text-white disabled:opacity-50">{isEnding ? "Ending..." : "Yes"}</button>
        </div>
      </dialog>
    </main>
  );
}
