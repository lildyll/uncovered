"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { ArrowRight, Flame, Home } from "lucide-react";
import { useRoomSync } from "@/lib/use-room-sync";
import ConnectionStatus from "@/components/ConnectionStatus";
import { supabase } from "@/lib/supabase";
import VoteWaiting from "@/components/VoteWaiting";
import { GamePolishStyles } from "@/components/GamePolish";
import TestBotControls from "@/components/TestBotControls";
import HostMenu from "@/components/HostMenu";
import TrophyStack from "@/components/TrophyStack";
import { calculateGameTrophies } from "@/lib/game-trophies";
import CelebrationBurst from "@/components/CelebrationBurst";
import ResultCelebration from "@/components/ResultCelebration";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useRoomAvatarUrls } from "@/lib/use-room-avatar-urls";
import { createNextSpicyQuestion,
  SPICY_TOTAL_ROUNDS, 
 } from "@/lib/spicy";
import type { Player, Room } from "@/lib/types";

function voteRoundKey(room: Room) {
  return `${room.id}:${room.current_round}:${room.current_question}`;
}

type VoteCount = { key: string; count: number; sequence: number };

type Result = {
  answer: string;
  count: number;
  percent: number;
  voters: { id: string; name: string }[];
};

function AnimatedPercentage({
  percent,
  delay = 150,
  unanimous = false,
  burstKey = "",
}: {
  percent: number;
  delay?: number;
  unanimous?: boolean;
  burstKey?: string;
}) {
  const [displayPercent, setDisplayPercent] = useState(0);

  useEffect(() => {
    setDisplayPercent(0);

    const timeout = window.setTimeout(() => {
      const duration = 700;
      const startTime = performance.now();

      function animate(currentTime: number) {
        const progress = Math.min(
          (currentTime - startTime) / duration,
          1
        );

        // Smooth ease-out animation.
        const easedProgress = 1 - Math.pow(1 - progress, 3);

        setDisplayPercent(
          Math.round(percent * easedProgress)
        );

        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      }

      requestAnimationFrame(animate);
    }, delay);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [percent, delay]);

  return (
    <>
      {unanimous && displayPercent === 100 && burstKey && <CelebrationBurst kind="confetti" triggerKey={burstKey} />}
      <p className="relative z-10 text-2xl font-black text-blue-500" aria-label={`${displayPercent}%`}>
        {unanimous && displayPercent === 100 ? (
          <span className="unanimous-glow text-amber-600 dark:text-amber-300" aria-hidden="true">
            {"100%".split("").map((digit, i) => <span key={i} className="unanimous-digit inline-block" style={{ animationDelay: `${i * 110}ms` }}>{digit}</span>)}
          </span>
        ) : `${displayPercent}%`}
      </p>

      <div className="mt-1 h-3 overflow-hidden rounded-full bg-sky-100 dark:bg-slate-700">
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-400 to-purple-500 transition-[width] duration-700 ease-out"
          style={{
            width: `${displayPercent}%`,
          }}
        />
      </div>
    </>
  );
}

export default function SpicyGamePage() {
  
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = params.code;
  const playerId = searchParams.get("playerId");
  const playerName = searchParams.get("name") || "Player";
  const isHost = searchParams.get("host") === "true";

  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const avatarUrls = useRoomAvatarUrls(room?.id || "", players);
  const [results, setResults] = useState<Result[]>([]);
  const [voteCount, setVoteCount] = useState<VoteCount | null>(null);
  const activeVoteRound = useRef("");
  const initializedQuestion = useRef("");
  const submitLock = useRef(false);
  const voteReadSequence = useRef(0);
  const [selectedAnswer, setSelectedAnswer] =
    useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isReturningHome, setIsReturningHome] = useState(false);
  const [error, setError] = useState("");

  const loadPlayers = useCallback(async (roomId: string) => {
    const { data, error: playerError } = await supabase
      .from("players")
      .select("id, room_id, name, score, created_at, photo_path")
      .eq("room_id", roomId)
      .order("created_at", { ascending: true });

    if (playerError) {
      setError(playerError.message);
      return [];
    }

    const loadedPlayers = data || [];
    setPlayers(loadedPlayers);

    return loadedPlayers;
  }, []);

  const loadResults = useCallback(async (currentRoom: Room) => {
    if (!currentRoom.option_one || !currentRoom.option_two) {
      setError("This question is missing answer options.");
      return;
    }

    const { data: answers, error: answerError } =
      await supabase
        .from("spicy_answers")
        .select("answer, player_id")
        .eq("room_id", currentRoom.id)
        .eq("round", currentRoom.current_round);

    if (answerError) {
      setError(answerError.message);
      return;
    }

    const { data: resultPlayers, error: playerError } =
      await supabase
        .from("players")
        .select("id, name")
        .eq("room_id", currentRoom.id);

    if (playerError) {
      setError(playerError.message);
      return;
    }

    const playerNames = new Map(
      (resultPlayers || []).map((player) => [
        player.id,
        player.name,
      ])
    );

    const total = answers?.length || 0;

    const optionOneAnswers =
      answers?.filter(
        (item) => item.answer === currentRoom.option_one
      ) || [];

    const optionTwoAnswers =
      answers?.filter(
        (item) => item.answer === currentRoom.option_two
      ) || [];

    setResults([
      {
        answer: currentRoom.option_one,
        count: optionOneAnswers.length,
        percent: total
          ? Math.round(
              (optionOneAnswers.length / total) * 100
            )
          : 0,
        voters: optionOneAnswers.map(item => ({ id: item.player_id, name: playerNames.get(item.player_id) || "Player" })),
      },
      {
        answer: currentRoom.option_two,
        count: optionTwoAnswers.length,
        percent: total
          ? Math.round(
              (optionTwoAnswers.length / total) * 100
            )
          : 0,
        voters: optionTwoAnswers.map(item => ({ id: item.player_id, name: playerNames.get(item.player_id) || "Player" })),
      },
    ]);
  }, []);

  const applyRoomState = useCallback(
    async (newRoom: Room) => {
      activeVoteRound.current = newRoom.game_phase === "question" && newRoom.game_started
        ? voteRoundKey(newRoom) : "";
      setRoom(newRoom);

      if (
        newRoom.game_phase === "lobby" &&
        !newRoom.game_started
      ) {
        if (isHost) {
          router.push(
            `/host/${code}?name=${encodeURIComponent(
              playerName
            )}&playerId=${playerId || ""}`
          );
        } else {
          router.push(
            `/room/${code}?name=${encodeURIComponent(
              playerName
            )}&playerId=${playerId || ""}`
          );
        }

        return;
      }

      if (newRoom.game_phase === "question") {
        const questionKey = voteRoundKey(newRoom);
        if (initializedQuestion.current === questionKey) return;
        initializedQuestion.current = questionKey;
        setError("");
        setIsAdvancing(false);
        setResults([]);
        setSelectedAnswer(null);

        if (playerId) {
          const { data: existingAnswer } = await supabase
            .from("spicy_answers")
            .select("answer")
            .eq("room_id", newRoom.id)
            .eq("player_id", playerId)
            .eq("round", newRoom.current_round)
            .maybeSingle();

          if (existingAnswer) {
            setSelectedAnswer(existingAnswer.answer);
          }
        }
      }

      if (newRoom.game_phase === "results") {
        await loadResults(newRoom);
      }
    },
    [
      loadResults,
      playerId,
      playerName,
      isHost,
      code,
      router,
    ]
  );

  const sync = useRoomSync(code, async (snapshot) => {
    if (!room || room.id !== snapshot.id) await loadPlayers(snapshot.id);
    await applyRoomState(snapshot);
  });

  useEffect(() => {
    if (!room?.id) return;
    const channel = supabase.channel(`players-sync-${room.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `room_id=eq.${room.id}`,
        },
        async () => {
          await loadPlayers(room.id);
        }
      )
      .subscribe(state => { if (state === "SUBSCRIBED") void loadPlayers(room.id); });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id,  loadPlayers]);

  async function checkIfEveryoneAnswered() {
    if (!room || room.game_phase !== "question" || players.length === 0) return;

    const key = voteRoundKey(room);
    const sequence = ++voteReadSequence.current;
    const { count, error: countError } = await supabase
      .from("spicy_answers")
      .select("*", {
        count: "exact",
        head: true,
      })
      .eq("room_id", room.id)
      .eq("round", room.current_round);

    if (countError) {
      setError(countError.message);
      return;
    }

    // Reuse the existing aggregate read; late responses cannot replace a newer round.
    if (count !== null && activeVoteRound.current === key) {
      setVoteCount(previous => previous?.key === key && previous.sequence > sequence
        ? previous : { key, count, sequence });
    }

    if (activeVoteRound.current === key && (count || 0) >= players.length) {
      const { error: updateError } = await supabase
        .from("rooms")
        .update({
          game_phase: "results",
        })
        .eq("id", room.id)
        .eq("current_round", room.current_round)
        .eq("game_phase", "question");

      if (updateError) {
        setError(updateError.message);
      }
    }
  }

  useEffect(() => {
    if (!room?.id || room.game_phase !== "question") return;

    const channel = supabase
      .channel(
        `spicy-answers-${room.id}-${room.current_round}`
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "spicy_answers",
          filter: `room_id=eq.${room.id}`,
        },
        () => {
          checkIfEveryoneAnswered();
        }
      )
      .subscribe(state => { if (state === "SUBSCRIBED") void checkIfEveryoneAnswered(); });

    checkIfEveryoneAnswered();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id, room?.current_round, room?.game_phase, players.length]);

  async function submitAnswer(answer: string | null) {
    if (
      !room ||
      !playerId ||
      !answer ||
      selectedAnswer ||
      isSubmitting || submitLock.current
    ) {
      if (!playerId) {
        setError(
          "Missing player ID. Return home and rejoin."
        );
      } else if (!answer) {
        setError("This question has no answer options.");
      }

      return;
    }

    const submittedKey = voteRoundKey(room);
    submitLock.current = true;
    setIsSubmitting(true);
    setError("");

    try {
    const { error: answerError } = await supabase
      .from("spicy_answers")
      .upsert(
        {
          room_id: room.id,
          player_id: playerId,
          round: room.current_round,
          answer,
        },
        {
          onConflict: "room_id,player_id,round",
        }
      );

    if (answerError) {
      setError(answerError.message);
      return;
    }

    if (activeVoteRound.current === submittedKey) setSelectedAnswer(answer);

    await checkIfEveryoneAnswered();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your answer. Try again.");
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  const totalRounds = room?.game_total_rounds || 20;
  async function nextQuestion() {
    if (!room || !isHost || isAdvancing) return;

    setIsAdvancing(true);
    setError("");

    try {
      if (room.current_round >= totalRounds && !room.trophy_phase) {
        const calculated = await calculateGameTrophies(room, players, "spicy");
        const { error: trophyError } = await supabase.from("rooms").update({
          trophy_phase: true,
          game_trophies: calculated,
        }).eq("id", room.id).eq("game_phase", "results").eq("trophy_phase", false);
        if (trophyError) throw new Error(trophyError.message);
        return;
      }
      if (room.current_round >= totalRounds) {

        const { error: lobbyError } = await supabase
          .from("rooms")
          .update({
            game_started: false,
            game_phase: "lobby",

            current_round: 0,
            current_question: null,
            current_question_type: null,
            option_one: null,
            option_two: null,
            used_spicy_question_ids: [],
            uncovered_rounds: [],
            current_result_uncovered: false,
            trophy_phase: false,
            game_trophies: [],
          })
          .eq("id", room.id);

        if (lobbyError) {
          throw new Error(lobbyError.message);
        }
        // Room is already in lobby. A cleanup failure must not trap players.
        const { error: answerDeleteError } = await supabase.from("spicy_answers")
          .delete().eq("room_id", room.id);
        if (answerDeleteError) console.warn("Answer cleanup failed:", answerDeleteError.message);


        return;
      }

      await createNextSpicyQuestion(
        room.id,
        room.current_round + 1
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not load the next question."
      );
    } finally {
      setIsAdvancing(false);
    }
  }

  async function returnHome() {
    if (isReturningHome) return;
    setIsReturningHome(true);
    setError("");

    try {
      if (isHost && room) {
        const { error: deleteError } = await supabase
          .from("rooms")
          .delete()
          .eq("id", room.id);
        if (deleteError) throw new Error(deleteError.message);
      } else if (playerId) {
        const { error: deleteError } = await supabase
          .from("players")
          .delete()
          .eq("id", playerId);
        if (deleteError) throw new Error(deleteError.message);
      }

      router.push("/");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not return home.");
      setIsReturningHome(false);
    }
  }

  if (!room) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-br from-sky-300 dark:from-slate-950 via-sky-200 dark:via-slate-900 to-cyan-100 dark:to-indigo-950 p-4">
        <ConnectionStatus {...sync} error={error} />
        <p className="text-xl font-black text-white">
          Connecting...
        </p>
      </main>
    );
  }

  return (
    <main className="relative flex h-dvh min-h-0 flex-col items-center overflow-hidden bg-gradient-to-br from-sky-300 dark:from-slate-950 via-sky-200 dark:via-slate-900 to-cyan-100 dark:to-indigo-950 px-3 pt-16 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="absolute left-10 top-20 h-32 w-32 rounded-full bg-white/20 dark:bg-white/10 blur-2xl" />
      <div className="absolute bottom-10 right-10 h-40 w-40 rounded-full bg-cyan-200/30 blur-3xl" />

      {room && <HostMenu roomId={room.id} game="spicy" isHost={isHost} />}
      {room.is_test_room && isHost && <TestBotControls room={room} isHost={isHost} />}
        {room.game_phase !== "finished" && !room.trophy_phase && (
          <p className="mb-2 shrink-0 text-sm font-bold text-sky-800 dark:text-sky-200">
            Round {room.current_round} / {totalRounds}
          </p>
        )}
      <GamePolishStyles />
      <style>{`@keyframes unanimousWave {0%, 30%, 100% {transform:translateY(0)} 13% {transform:translateY(-4px)}} .unanimous-digit {animation:unanimousWave 1.8s ease-in-out infinite} .unanimous-glow {text-shadow:0 0 12px rgba(245,158,11,.65)} @media(prefers-reduced-motion:reduce){.unanimous-digit{animation:none}}`}</style>
      <section className="relative z-10 flex min-h-0 w-full max-w-2xl flex-1 flex-col rounded-3xl border border-white/50 dark:border-slate-600/60 bg-white/70 dark:bg-slate-900/85 p-3 text-center shadow-2xl sm:p-5">
        <ConnectionStatus {...sync} error={error} />
        {!room.trophy_phase && (
        <div className="flex shrink-0 items-center justify-center gap-2">
          <Flame className="h-7 w-7 text-red-400" />
          <p className="text-sm font-black uppercase tracking-widest text-sky-600 dark:text-sky-300">
            Spicy
          </p>
        </div>
        )}



        <div key={`${room.id}:${room.current_round}:${room.game_phase}:${Boolean(room.trophy_phase)}`} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 ${room.game_phase === "question" || (room.game_phase === "results" && !room.trophy_phase) ? "flex flex-col" : ""} ${room.game_phase === "question" ? "uncovered-question-enter" : ""}`}>
        {room.game_phase === "question" && (
          <>
            <h1 className="mt-3 text-2xl font-black leading-tight text-slate-800 dark:text-slate-100 md:text-4xl">
              {room.current_question}
            </h1>
            {selectedAnswer ? <VoteWaiting
              game="spicy"
              roundKey={voteRoundKey(room)}
              answered={voteCount?.key === voteRoundKey(room) ? Math.max(1, voteCount.count) : null}
              total={players.length}
            /> : (<>


            <div className="mt-3 grid flex-1 auto-rows-fr grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() =>
                  submitAnswer(room.option_one)
                }
                disabled={
                  Boolean(selectedAnswer) || isSubmitting
                }
                className={`min-h-24 w-full break-words rounded-3xl px-4 py-4 text-2xl font-black text-white shadow-lg transition md:text-3xl ${
                  selectedAnswer === room.option_one
                    ? "scale-[1.02] bg-emerald-600 ring-4 ring-white"
                    : "bg-gradient-to-r from-emerald-400 to-green-400 hover:scale-[1.02]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {players.find(p => p.name === room.option_one) && (
                  <span className="mb-2 flex justify-center"><PlayerAvatar name={room.option_one || "Player"} src={avatarUrls[players.find(p => p.name === room.option_one)!.id]} size="md" /></span>
                )}
                {room.option_one}
              </button>

              <button
                type="button"
                onClick={() =>
                  submitAnswer(room.option_two)
                }
                disabled={
                  Boolean(selectedAnswer) || isSubmitting
                }
                className={`min-h-24 w-full break-words rounded-3xl px-4 py-4 text-2xl font-black text-white shadow-lg transition md:text-3xl ${
                  selectedAnswer === room.option_two
                    ? "scale-[1.02] bg-pink-600 ring-4 ring-white"
                    : "bg-gradient-to-r from-red-400 to-pink-400 hover:scale-[1.02]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {players.find(p => p.name === room.option_two) && (
                  <span className="mb-2 flex justify-center"><PlayerAvatar name={room.option_two || "Player"} src={avatarUrls[players.find(p => p.name === room.option_two)!.id]} size="md" /></span>
                )}
                {room.option_two}
              </button>
            </div>


                      </>)}
          </>
        )}

        {room.game_phase === "results" && room.trophy_phase && (
          <TrophyStack trophies={room.game_trophies || []} players={players} avatarUrls={avatarUrls}
            isHost={isHost} busy={isAdvancing} onReturn={nextQuestion} />
        )}

        {room.game_phase === "results" && !room.trophy_phase && (
          <>
            <ResultCelebration
              roundKey={`${room.id}:${room.current_round}:${room.current_question}`}
              uncovered={Boolean(room.current_result_uncovered)}
            />
            <h1 className="mt-3 text-2xl font-black leading-tight text-slate-800 dark:text-slate-100 md:text-4xl">
              {room.current_question}
            </h1>

            <div className="mt-3 grid flex-1 auto-rows-fr gap-3">
              {results.map((result, index) => (
                <div
                  key={result.answer}
                  className={`relative isolate flex min-h-28 flex-col justify-center rounded-3xl p-4 shadow-md transition-colors ${result.count > 0 && results.every(r => r === result || r.count < result.count) ? "bg-emerald-50 ring-2 ring-inset ring-emerald-400 dark:bg-emerald-950/50 dark:ring-emerald-500" : "bg-white dark:bg-slate-800"}`}
                >
                  <div className="mb-2 flex items-start justify-between gap-4">
                    <p className="min-w-0 flex-1 break-words text-left text-lg font-black text-slate-800 dark:text-slate-100 md:text-2xl">
                      {result.answer}
                    </p>

                    <div className="w-20 shrink-0 sm:w-28">
                      <AnimatedPercentage
                        percent={result.percent}
                            unanimous={result.percent === 100 && result.count >= 2 && results.every(r => r === result || r.count === 0)}
                            burstKey={`${room.id}:${room.current_round}:${room.current_question}:${index}:unanimous`}
                        delay={200 + index * 150}
                      />
                    </div>
                  </div>

                  <p className="mt-2 text-sm font-bold text-slate-400 dark:text-slate-400">
                    {result.count} vote
                    {result.count === 1 ? "" : "s"}
                  </p>
                  {room.current_result_uncovered && (
                    <div className="mt-2 flex flex-wrap justify-center gap-2">
                      {result.voters.map((voter) => (
                        <span
                          key={voter.id}
                          className="inline-flex max-w-full items-center gap-1 break-all rounded-full bg-pink-100 dark:bg-pink-950 px-2 py-1 text-sm font-black text-pink-700 dark:text-pink-300"
                        >
                          <PlayerAvatar name={voter.name} src={avatarUrls[voter.id]} size="sm" />
                          {voter.name}
                        </span>
                      ))}

                      {result.voters.length === 0 && (
                        <span className="text-sm font-bold text-slate-400 dark:text-slate-400">
                          Nobody chose this
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>


          </>
        )}

        {room.game_phase === "finished" && (
          <>
            <h1 className="mt-3 text-5xl font-black text-slate-800 dark:text-slate-100">
              Game Complete!
            </h1>

            <p className="mt-2 text-lg font-bold text-sky-700 dark:text-sky-300">
              You completed all {totalRounds} rounds of Spicy.
            </p>

            <button
              type="button"
              onClick={returnHome}
              disabled={isReturningHome}
              className={`mt-3 w-full rounded-3xl px-4 py-3 text-xl font-black text-white shadow-lg transition disabled:cursor-not-allowed ${
                isReturningHome
                  ? "scale-[1.02] bg-blue-700 ring-4 ring-blue-200 dark:ring-blue-900"
                  : "bg-gradient-to-r from-blue-500 to-sky-400 hover:scale-[1.02]"
              }`}
            >
              <span className="flex items-center justify-center gap-3">
                <Home className="h-6 w-6" />
                {isReturningHome ? "Returning..." : "Return Home"}
              </span>
            </button>
          </>
        )}

        </div>
        <footer className="shrink-0 border-t border-sky-200/60 pt-2 dark:border-slate-700">

          
          {room.game_phase === "results" && !room.trophy_phase && (
            <>
            {isHost ? (
              <button
                type="button"
                onClick={nextQuestion}
                disabled={isAdvancing}
                className="mt-3 w-full rounded-3xl bg-gradient-to-r from-emerald-400 to-green-400 px-4 py-3 text-xl font-black text-white shadow-lg transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center justify-center gap-3">
                  {isAdvancing
                    ? "Loading..."
                    : room.current_round >= totalRounds
                      ? "Finish Game"
                      : "Next Question"}

                  <ArrowRight className="h-6 w-6" />
                </span>
              </button>
            ) : (
              <p className="mt-3 text-lg font-bold text-sky-700 dark:text-sky-300">
                Waiting for the host to continue...
              </p>
            )}
            </>
          )}
        {error && (
          <p className="mt-2 font-bold text-red-500">
            {error}
          </p>
        )}

        <p className="mt-1 text-xs font-semibold text-slate-400 dark:text-slate-400">
          Playing as {playerName}
        </p>
      </footer>
      </section>
    </main>
  );
}