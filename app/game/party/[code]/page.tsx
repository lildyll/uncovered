"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import {
  ArrowRight,
  GlassWater,
  Home,
  ListOrdered,
  PartyPopper,
  Wine,
} from "lucide-react";
import { useRoomSync } from "@/lib/use-room-sync";
import ConnectionStatus from "@/components/ConnectionStatus";
import { supabase } from "@/lib/supabase";
import VoteWaiting from "@/components/VoteWaiting";
import { GamePolishStyles } from "@/components/GamePolish";
import TestBotControls from "@/components/TestBotControls";
import HostMenu from "@/components/HostMenu";
import TrophyStack from "@/components/TrophyStack";
import { calculateGameTrophies } from "@/lib/game-trophies";
import ResultCelebration from "@/components/ResultCelebration";
import CelebrationBurst from "@/components/CelebrationBurst";
import { Crown } from "lucide-react";
import DraggablePlayerRanking from "@/components/DraggablePlayerRanking";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useRoomAvatarUrls } from "@/lib/use-room-avatar-urls";
import {
  createNextPartyQuestion,
  formatShotValue,
  PARTY_TOTAL_ROUNDS,
} from "@/lib/party";
import type {
  Player,
  Room,
} from "@/lib/types";

function voteRoundKey(room: Room) {
  return `${room.id}:${room.current_round}:${room.current_question}`;
}

type VoteCount = { key: string; count: number; sequence: number };

type BinaryResult = {
  answer: string;
  count: number;
  percent: number;
  voters: { id: string; name: string }[];
};

type ShotVote = {
  voter: string;
  playerId: string;
  value: number;
};

type RankingResult = {
  playerId: string;
  name: string;
  averagePlacement: number;
};

type RankingReveal = {
  voter: string;
  playerId: string;
  ranking: string[];
};

function AnimatedPercentage({
  percent,
  delay = 150,
  unanimous = false,
  burstKey = "",
  barClassName = "bg-gradient-to-r from-violet-400 to-purple-500",
}: {
  percent: number;
  delay?: number;
  unanimous?: boolean;
  burstKey?: string;
  barClassName?: string;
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
          className={`h-full rounded-full transition-[width] duration-700 ease-out ${barClassName}`}
          style={{
            width: `${displayPercent}%`,
          }}
        />
      </div>
    </>
  );
}

export default function PartyGamePage() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = params.code;
  const playerId = searchParams.get("playerId");
  const playerName =
    searchParams.get("name") || "Player";
  const isHost =
    searchParams.get("host") === "true";

  const [room, setRoom] =
    useState<Room | null>(null);
  const [players, setPlayers] =
    useState<Player[]>([]);
  const avatarUrls = useRoomAvatarUrls(room?.id || "", players);

  const [binaryResults, setBinaryResults] =
    useState<BinaryResult[]>([]);
  const [shotAverage, setShotAverage] =
    useState(0);
  const [shotVotes, setShotVotes] =
    useState<ShotVote[]>([]);
  const [rankingResults, setRankingResults] =
    useState<RankingResult[]>([]);
  const [rankingReveals, setRankingReveals] =
    useState<RankingReveal[]>([]);

  const [voteCount, setVoteCount] = useState<VoteCount | null>(null);
  const activeVoteRound = useRef("");
  const initializedQuestion = useRef("");
  const submitLock = useRef(false);
  const voteReadSequence = useRef(0);
  const [selectedAnswer, setSelectedAnswer] =
    useState<string | null>(null);
  const [shotValue, setShotValue] =
    useState(5);
  const [ranking, setRanking] =
    useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] =
    useState(false);
  const [isAdvancing, setIsAdvancing] =
    useState(false);
  const [isReturningHome, setIsReturningHome] =
    useState(false);
  const [error, setError] =
    useState("");

  const resultScrollRef = useRef<HTMLDivElement>(null);
  const rankingStageRef = useRef<HTMLDivElement>(null);
  const [rankingDataKey, setRankingDataKey] = useState("");
  const [reveal, setReveal] = useState({ key: "", count: 0 });

  // Keep the stored slider values numeric; only change their labels.
  const isShotsQuestion = /\bshots\b/i.test(room?.current_question || "");

  function displayScaleValue(value: number): string {
    if (!isShotsQuestion) {
      return value >= 11 ? "10+" : String(value);
    }
    return formatShotValue(value);
  }

  const playerMap = useMemo(
    () =>
      new Map(
        players.map((player) => [
          player.id,
          player.name,
        ])
      ),
    [players]
  );

  const loadPlayers = useCallback(
    async (roomId: string) => {
      const { data, error: playerError } =
        await supabase
          .from("players")
          .select(
            "id, room_id, name, score, created_at, photo_path"
          )
          .eq("room_id", roomId)
          .order("created_at", {
            ascending: true,
          });

      if (playerError) {
        setError(playerError.message);
        return [];
      }

      const loadedPlayers = data || [];
      setPlayers(loadedPlayers);

      return loadedPlayers;
    },
    []
  );

  const loadResults = useCallback(
    async (currentRoom: Room) => {
      const { data: answers, error: answerError } =
        await supabase
          .from("party_answers")
          .select("answer, player_id")
          .eq("room_id", currentRoom.id)
          .eq(
            "round",
            currentRoom.current_round
          );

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

      const names = new Map(
        (resultPlayers || []).map((player) => [
          player.id,
          player.name,
        ])
      );

      const answerRows = answers || [];
      const total = answerRows.length;

      setBinaryResults([]);
      setShotVotes([]);
      setRankingResults([]);
      setRankingReveals([]);


      if (
        currentRoom.current_question_type ===
          "would_you_rather" ||
        currentRoom.current_question_type ===
          "never_have_i_ever" ||
        currentRoom.current_question_type === "yes_no" ||
        currentRoom.current_question_type === "player_choice"
      ) {
        if (
          !currentRoom.option_one ||
          !currentRoom.option_two
        ) {
          setError(
            "This question is missing answer options."
          );
          return;
        }

        const firstAnswers = answerRows.filter(
          (item) =>
            item.answer === currentRoom.option_one
        );

        const secondAnswers = answerRows.filter(
          (item) =>
            item.answer === currentRoom.option_two
        );

        setBinaryResults([
          {
            answer: currentRoom.option_one,
            count: firstAnswers.length,
            percent: total
              ? Math.round(
                  (firstAnswers.length / total) *
                    100
                )
              : 0,
            voters: firstAnswers.map(item => ({ id: item.player_id, name: names.get(item.player_id) || "Player" })),
          },
          {
            answer: currentRoom.option_two,
            count: secondAnswers.length,
            percent: total
              ? Math.round(
                  (secondAnswers.length / total) *
                    100
                )
              : 0,
            voters: secondAnswers.map(item => ({ id: item.player_id, name: names.get(item.player_id) || "Player" })),
          },
        ]);

        return;
      }

      if (
        currentRoom.current_question_type ===
        "how_many_shots"
      ) {
        const parsedVotes = answerRows
          .map((item) => ({
            voter:
              names.get(item.player_id) ||
              "Unknown",
            playerId: item.player_id,
            value: Number(item.answer),
          }))
          .filter((item) =>
            Number.isFinite(item.value)
          );

        const average = parsedVotes.length
          ? parsedVotes.reduce(
              (sum, item) =>
                sum + item.value,
              0
            ) / parsedVotes.length
          : 0;

        setShotAverage(average);
        setShotVotes(parsedVotes);
        return;
      }

      if (
        currentRoom.current_question_type ===
        "most_likely"
      ) {
        const allPlayers = resultPlayers || [];

        // Store the total placement index for every player.
        // Index 0 = #1 Most Likely
        // Index 1 = #2
        // Index 2 = #3, etc.
        const placementTotals = new Map<string, number>(
          allPlayers.map((player) => [player.id, 0])
        );

        const placementCounts = new Map<string, number>(
          allPlayers.map((player) => [player.id, 0])
        );

        const reveals: RankingReveal[] = [];

        for (const item of answerRows) {
          try {
            const rankedPlayerIds = JSON.parse(
              item.answer
            ) as string[];

            if (!Array.isArray(rankedPlayerIds)) {
              continue;
            }

            rankedPlayerIds.forEach((rankedPlayerId, index) => {
              if (!placementTotals.has(rankedPlayerId)) {
                return;
              }

              placementTotals.set(
                rankedPlayerId,
                (placementTotals.get(rankedPlayerId) || 0) + index
              );

              placementCounts.set(
                rankedPlayerId,
                (placementCounts.get(rankedPlayerId) || 0) + 1
              );
            });

            reveals.push({
              voter: names.get(item.player_id) || "Unknown",
              playerId: item.player_id,
              ranking: rankedPlayerIds
                .map((id) => names.get(id))
                .filter((name): name is string => Boolean(name)),
            });
          } catch {
            // Ignore malformed ranking answers.
          }
        }

        const finalRanking = allPlayers
          .map((player) => {
            const count = placementCounts.get(player.id) || 0;
            const total = placementTotals.get(player.id) || 0;

            return {
              playerId: player.id,
              name: player.name,

              // Add 1 because the stored indexes start at zero.
              // 0 becomes placement 1, 1 becomes placement 2, etc.
              averagePlacement: count
                ? total / count + 1
                : allPlayers.length,
            };
          })
          .sort((a, b) => {
            // Smaller placement means more likely.
            const placementDifference =
              a.averagePlacement - b.averagePlacement;

            if (placementDifference !== 0) {
              return placementDifference;
            }

            // Stable alphabetical fallback for an exact tie.
            return a.name.localeCompare(b.name);
          });

        setRankingDataKey(`${currentRoom.id}:${currentRoom.current_round}:${currentRoom.current_question}`);
        setRankingResults(finalRanking);
        setRankingReveals(reveals);
      }
    },
    []
  );

  const applyRoomState = useCallback(
    async (nextRoom: Room) => {
      activeVoteRound.current = nextRoom.game_phase === "question" && nextRoom.game_started
        ? voteRoundKey(nextRoom) : "";
      setRoom(nextRoom);

      if (
        nextRoom.game_phase === "lobby" &&
        !nextRoom.game_started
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

      if (
        nextRoom.game_phase === "question"
      ) {
        const questionKey = voteRoundKey(nextRoom);
        if (initializedQuestion.current === questionKey) return;
        initializedQuestion.current = questionKey;
        setError("");
        setIsAdvancing(false);
        setRankingDataKey("");
        setReveal({ key: "", count: 0 });
        setBinaryResults([]);
        setShotVotes([]);
        setRankingResults([]);
        setRankingReveals([]);
        setSelectedAnswer(null);
        setShotValue(5);
  
        const currentPlayers =
          await loadPlayers(nextRoom.id);

        setRanking(
          currentPlayers.map(
            (player) => player.id
          )
        );

        if (playerId) {
          const { data: existingAnswer } =
            await supabase
              .from("party_answers")
              .select("answer")
              .eq(
                "room_id",
                nextRoom.id
              )
              .eq(
                "player_id",
                playerId
              )
              .eq(
                "round",
                nextRoom.current_round
              )
              .maybeSingle();

          if (existingAnswer) {
            setSelectedAnswer(
              existingAnswer.answer
            );

            if (
              nextRoom.current_question_type ===
              "how_many_shots"
            ) {
              setShotValue(
                Number(existingAnswer.answer)
              );
            }

            if (
              nextRoom.current_question_type ===
              "most_likely"
            ) {
              try {
                setRanking(
                  JSON.parse(
                    existingAnswer.answer
                  )
                );
              } catch {
                // Keep default ranking.
              }
            }
          }
        }
      }

      if (
        nextRoom.game_phase === "results"
      ) {
        await loadResults(nextRoom);
      }
    },
    [
      loadPlayers,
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
  }, [
    room?.id,
    
    loadPlayers,
  ]);

  const checkIfEveryoneAnswered =
    useCallback(async () => {
      if (
        !room ||
        room.game_phase !== "question" ||
        players.length === 0
      ) {
        return;
      }

      const key = voteRoundKey(room);
      const sequence = ++voteReadSequence.current;
      const { count, error: countError } =
        await supabase
          .from("party_answers")
          .select("*", {
            count: "exact",
            head: true,
          })
          .eq("room_id", room.id)
          .eq(
            "round",
            room.current_round
          );

      if (countError) {
        setError(countError.message);
        return;
      }

      // Reuse the existing aggregate read; late responses cannot replace a newer round.
      if (count !== null && activeVoteRound.current === key) {
        setVoteCount(previous => previous?.key === key && previous.sequence > sequence
          ? previous : { key, count, sequence });
      }

      if (
        activeVoteRound.current === key && (count || 0) >= players.length
      ) {
        const { error: updateError } =
          await supabase
            .from("rooms")
            .update({
              game_phase: "results",
            })
            .eq("id", room.id)
            .eq(
              "current_round",
              room.current_round
            )
            .eq(
              "game_phase",
              "question"
            );

        if (updateError) {
          setError(updateError.message);
        }
      }
    }, [room, players.length]);

  useEffect(() => {
    if (!room?.id || room.game_phase !== "question") return;

    const channel = supabase
      .channel(
        `party-answers-${room.id}-${room.current_round}`
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "party_answers",
          filter: `room_id=eq.${room.id}`,
        },
        checkIfEveryoneAnswered
      )
      .subscribe(state => { if (state === "SUBSCRIBED") void checkIfEveryoneAnswered(); });

    checkIfEveryoneAnswered();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    room?.id,
    room?.current_round,
    checkIfEveryoneAnswered,
  ]);

  const rankingRoundKey = room?.game_phase === "results" && !room.trophy_phase && room.current_question_type === "most_likely"
    ? `${room.id}:${room.current_round}:${room.current_question}` : "";
  const rankingReady = Boolean(rankingRoundKey && rankingDataKey === rankingRoundKey && rankingResults.length);
  const revealedRankingCount = rankingReady && reveal.key === rankingRoundKey ? reveal.count : 0;

  useEffect(() => {
    if (!rankingReady) return;
    const timers = Array.from({ length: rankingResults.length }, (_, index) =>
      window.setTimeout(() => {
        setReveal(previous => ({ key: rankingRoundKey, count: Math.max(previous.key === rankingRoundKey ? previous.count : 0, index + 1) }));
      }, 700 + index * 900)
    );
    return () => timers.forEach(window.clearTimeout);
  }, [rankingReady, rankingRoundKey, rankingResults.length]);

  // Keep the newest placement visible, even when a long list overflows.
  // Only follow the reveal; after it ends the player can scroll freely.
  useLayoutEffect(() => {
    if (!rankingReady || !revealedRankingCount) return;
    const scroller = resultScrollRef.current;
    if (!scroller) return;
    scroller.scrollTop = 0;
    const stage = rankingStageRef.current;
    const first = stage?.querySelector<HTMLElement>("[data-reveal-front]");
    if (first) {
      const viewport = scroller.getBoundingClientRect();
      const card = first.getBoundingClientRect();
      // On a very short screen or long question, prioritize the new reveal.
      if (card.bottom > viewport.bottom && card.top > viewport.top) {
        scroller.scrollTop = Math.max(0, card.top - viewport.top - 8);
      }
    }
  }, [rankingReady, rankingRoundKey, revealedRankingCount]);

  async function submitAnswer(
    answer: string
  ) {
    if (
      !room ||
      !playerId ||
      selectedAnswer ||
      isSubmitting || submitLock.current
    ) {
      if (!playerId) {
        setError(
          "Missing player ID. Return home and rejoin."
        );
      }
      return;
    }

    const submittedKey = voteRoundKey(room);
    submitLock.current = true;
    setIsSubmitting(true);
    setError("");

    try {
    const { error: answerError } =
      await supabase
        .from("party_answers")
        .upsert(
          {
            room_id: room.id,
            player_id: playerId,
            round:
              room.current_round,
            answer,
          },
          {
            onConflict:
              "room_id,player_id,round",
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
    if (
      !room ||
      !isHost ||
      isAdvancing
    ) {
      return;
    }

    setIsAdvancing(true);
    setError("");

    try {
      if (room.current_round >= totalRounds && !room.trophy_phase) {
        const calculated = await calculateGameTrophies(room, players, "party");
        const { error: trophyError } = await supabase.from("rooms").update({
          trophy_phase: true,
          game_trophies: calculated,
        }).eq("id", room.id).eq("game_phase", "results").eq("trophy_phase", false);
        if (trophyError) throw new Error(trophyError.message);
        return;
      }
      if (room.current_round >= totalRounds) {
        // Remove old answers so they cannot interfere
        // with another game played in this same room.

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
            used_party_question_ids: [],
            party_question_type_order: [],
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
        const { error: answerDeleteError } = await supabase.from("party_answers")
          .delete().eq("room_id", room.id);
        if (answerDeleteError) console.warn("Answer cleanup failed:", answerDeleteError.message);


        return;
      }

      await createNextPartyQuestion(
        room.id,
        room.current_round + 1
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not load the next Party question."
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

  const modeLabel =
  room?.current_question_type === "yes_no" ||
  room?.current_question_type === "player_choice"
    ? "Spicy"
    : room?.current_question_type === "would_you_rather"
      ? "Would You Rather"
      : room?.current_question_type === "never_have_i_ever"
        ? "Never Have I Ever"
        : room?.current_question_type === "how_many_shots"
          ? "How Many Shots?"
          : room?.current_question_type === "most_likely"
            ? "Who Is Most Likely?"
            : "Party Mode";

  const rankingRevealOrder = [...rankingResults].reverse();

  const revealedRanking = rankingRevealOrder
    .slice(0, revealedRankingCount)
    .reverse();

  const rankingRevealComplete =
    room?.current_question_type !== "most_likely" ||
    (rankingReady && revealedRankingCount >= rankingResults.length);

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

      {room && <HostMenu roomId={room.id} game="party" isHost={isHost} />}
      {room.is_test_room && isHost && <TestBotControls room={room} isHost={isHost} />}
      <style>{`@keyframes partyRankLand{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:translateY(0)}} .party-rank-land{animation:partyRankLand 260ms ease-out both} @media(prefers-reduced-motion:reduce){.party-rank-land{animation:none}} @keyframes podiumRise {0%{transform:scaleY(0)}75%{transform:scaleY(1.06)}100%{transform:scaleY(1)}} @keyframes podiumPlayer {0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:translateY(0)}} .podium-rise{transform-origin:bottom;animation:podiumRise 340ms cubic-bezier(.2,.8,.25,1) both} .podium-player{animation:podiumPlayer 240ms ease-out 340ms both} @media(prefers-reduced-motion:reduce){.podium-rise,.podium-player{animation:none!important}} @keyframes partyWinnerImpact {0%{transform:scale(.92);filter:brightness(1.2)}65%{transform:scale(1.045)}100%{transform:scale(1.03)}} .party-winner-impact{animation:partyWinnerImpact 480ms ease-out both}@media(prefers-reduced-motion:reduce){.party-winner-impact{animation:none}}`}</style>
        {room.game_phase !==
          "finished" && !room.trophy_phase && (
          <p className="mb-2 shrink-0 text-sm font-bold text-sky-800 dark:text-sky-200">
            Round {room.current_round} /{" "}
            {totalRounds}
          </p>
        )}
      <GamePolishStyles />
      <style>{`@keyframes unanimousWave {0%, 30%, 100% {transform:translateY(0)} 13% {transform:translateY(-4px)}} .unanimous-digit {animation:unanimousWave 1.8s ease-in-out infinite} .unanimous-glow {text-shadow:0 0 12px rgba(245,158,11,.65)} @media(prefers-reduced-motion:reduce){.unanimous-digit{animation:none}}`}</style>
      <style>{`.shot-slider::-webkit-slider-runnable-track{height:14px;border-radius:999px;background:#f9a8d4}.shot-slider::-webkit-slider-thumb{appearance:none;width:36px;height:36px;margin-top:-11px;border-radius:50%;background:#f43f5e;border:3px solid white;box-shadow:0 2px 6px #0003}.shot-slider::-moz-range-track{height:14px;border-radius:999px;background:#f9a8d4}.shot-slider::-moz-range-thumb{width:30px;height:30px;border-radius:50%;background:#f43f5e;border:3px solid white}.shot-slider:disabled{opacity:.6;cursor:default}`}</style>
      <section className="relative z-10 flex min-h-0 w-full max-w-2xl flex-1 flex-col rounded-3xl border border-white/50 dark:border-slate-600/60 bg-white/70 dark:bg-slate-900/85 p-3 text-center shadow-2xl sm:p-5">
        <ConnectionStatus {...sync} error={error} />
        {!room.trophy_phase && (
        <div className="flex shrink-0 items-center justify-center gap-2">
          {room.current_question_type ===
          "how_many_shots" ? (
            <Wine className="h-7 w-7 text-rose-500" />
          ) : room.current_question_type ===
            "most_likely" ? (
            <ListOrdered className="h-7 w-7 text-violet-500" />
          ) : room.current_question_type ===
            "never_have_i_ever" ? (
            <GlassWater className="h-7 w-7 text-violet-500" />
          ) : (
            <PartyPopper className="h-7 w-7 text-pink-500" />
          )}

          <p className="text-sm font-black uppercase tracking-widest text-sky-600 dark:text-sky-300">
            {modeLabel}
          </p>
        </div>
        )}



        <div ref={resultScrollRef} key={`${room.id}:${room.current_round}:${room.game_phase}:${Boolean(room.trophy_phase)}`} style={rankingReady && !rankingRevealComplete ? { overflowAnchor: "none" } : undefined} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 ${room.game_phase === "question" || (room.game_phase === "results" && !room.trophy_phase) ? "flex flex-col" : ""} ${room.game_phase === "question" ? "uncovered-question-enter" : ""}`}>
        {room.game_phase ===
          "question" && (
          <>
            <h1 className="mt-3 text-2xl font-black leading-tight text-slate-800 dark:text-slate-100 md:text-4xl">
              {room.current_question}
            </h1>
            {selectedAnswer ? <VoteWaiting
              game="party"
              roundKey={voteRoundKey(room)}
              answered={voteCount?.key === voteRoundKey(room) ? Math.max(1, voteCount.count) : null}
              total={players.length}
            /> : (<>


            {(room.current_question_type === "would_you_rather" ||
          room.current_question_type === "never_have_i_ever" ||
          room.current_question_type === "yes_no" ||
          room.current_question_type === "player_choice") && (
              <div className="mt-3 grid flex-1 auto-rows-fr grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    submitAnswer(
                      room.option_one || ""
                    )
                  }
                  disabled={
                    Boolean(
                      selectedAnswer
                    ) || isSubmitting
                  }
                  className={`min-h-24 w-full break-words rounded-3xl px-4 py-4 text-2xl font-black text-white shadow-lg transition ${
                    selectedAnswer ===
                    room.option_one
                      ? "scale-[1.02] bg-violet-600 ring-4 ring-white"
                      : "bg-gradient-to-r from-violet-400 to-purple-500 hover:scale-[1.02]"
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {room.option_one}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    submitAnswer(
                      room.option_two || ""
                    )
                  }
                  disabled={
                    Boolean(
                      selectedAnswer
                    ) || isSubmitting
                  }
                  className={`min-h-24 w-full break-words rounded-3xl px-4 py-4 text-2xl font-black text-white shadow-lg transition ${
                    selectedAnswer ===
                    room.option_two
                      ? "scale-[1.02] bg-pink-600 ring-4 ring-white"
                      : "bg-gradient-to-r from-pink-400 to-rose-500 hover:scale-[1.02]"
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {room.option_two}
                </button>
              </div>
            )}

            {room.current_question_type ===
              "how_many_shots" && (
              <div className="mt-2 rounded-3xl bg-white dark:bg-slate-800 p-4 shadow-md">
                <p className="flex min-h-[6.5rem] items-center justify-center break-words text-4xl font-black leading-tight text-rose-500">
                  {displayScaleValue(shotValue)}
                </p>

                <p className="mt-2 font-bold text-slate-500 dark:text-slate-400">
                  {isShotsQuestion ? (shotValue === 1 ? "shot" : "shots") : ""}
                </p>

                <input
                  type="range"
                  min={0}
                  max={11}
                  step={1}
                  value={shotValue}
                  disabled={
                    Boolean(
                      selectedAnswer
                    ) || isSubmitting
                  }
                  onChange={(event) =>
                    setShotValue(
                      Number(
                        event.target.value
                      )
                    )
                  }
                  className="shot-slider mt-3 h-12 w-full cursor-pointer touch-none appearance-none bg-transparent"
                />

                <div className="mt-2 flex justify-between text-sm font-black text-slate-400 dark:text-slate-400">
                  <span>0</span>
                  <span>5</span>
                  <span>10+</span>
                </div>


              </div>
            )}

            {room.current_question_type ===
              "most_likely" && (
              <div className="mt-3">
                <p className="mb-2 text-sm font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Most likely
                </p>

                <DraggablePlayerRanking
                  ranking={ranking}
                  onChange={setRanking}
                  players={players}
                  avatarUrls={avatarUrls}
                  disabled={Boolean(selectedAnswer) || isSubmitting}
                />

                <p className="mt-2 text-sm font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Least likely
                </p>


              </div>
            )}


                      </>)}
          </>
        )}

        {room.game_phase === "results" && room.trophy_phase && (
          <TrophyStack trophies={room.game_trophies || []} players={players} avatarUrls={avatarUrls}
            isHost={isHost} busy={isAdvancing} onReturn={nextQuestion} />
        )}

        {room.game_phase ===
          "results" && !room.trophy_phase && (
          <>
            <ResultCelebration
              roundKey={`${room.id}:${room.current_round}:${room.current_question}`}
              uncovered={Boolean(room.current_result_uncovered)}
            />
            <h1 className="mt-3 text-2xl font-black leading-tight text-slate-800 dark:text-slate-100 md:text-4xl">
              {room.current_question}
            </h1>

            {(room.current_question_type ===
              "would_you_rather" ||
              room.current_question_type ===
                "never_have_i_ever" ||
              room.current_question_type === "yes_no" ||
              room.current_question_type === "player_choice") && (
              <div className="mt-3 grid flex-1 auto-rows-fr gap-3">
                {binaryResults.map(
                  (result, index) => (
                    <div
                      key={result.answer}
                      className={`relative isolate flex min-h-28 flex-col justify-center rounded-3xl p-4 shadow-md transition-colors ${result.count > 0 && binaryResults.every(r => r === result || r.count < result.count) ? "bg-emerald-50 ring-2 ring-inset ring-emerald-400 dark:bg-emerald-950/50 dark:ring-emerald-500" : "bg-white dark:bg-slate-800"}`}
                    >
                      <div className="mb-2 flex items-start justify-between gap-4">
                        <p className="min-w-0 flex-1 break-words text-left text-lg font-black text-slate-800 dark:text-slate-100 md:text-2xl">
                          {result.answer}
                        </p>

                        <div className="w-20 shrink-0 sm:w-28">
                          <AnimatedPercentage
                            percent={result.percent}
                            unanimous={result.percent === 100 && result.count >= 2 && binaryResults.every(r => r === result || r.count === 0)}
                            burstKey={`${room.id}:${room.current_round}:${room.current_question}:${index}:unanimous`}
                            delay={200 + index * 150}
                            barClassName={
                              index === 0
                                ? "bg-gradient-to-r from-violet-400 to-purple-500"
                                : "bg-gradient-to-r from-pink-400 to-rose-500"
                            }
                          />
                        </div>
                      </div>

                      <p className="mt-2 text-sm font-bold text-slate-400 dark:text-slate-400">
                        {result.count} vote
                        {result.count === 1
                          ? ""
                          : "s"}
                      </p>

                      {room.current_result_uncovered && (
                        <div className="mt-2 flex flex-wrap justify-center gap-2">
                          {result.voters.map(
                            (voter) => (
                              <span
                                key={voter.id}
                                className="inline-flex max-w-full items-center gap-1 break-all rounded-full bg-pink-100 dark:bg-pink-950 px-2 py-1 text-sm font-black text-pink-700 dark:text-pink-300"
                              >
                                <PlayerAvatar name={voter.name} src={avatarUrls[voter.id]} size="sm" />
                                {voter.name}
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
            )}

            {room.current_question_type ===
              "how_many_shots" && (
              <div className="mt-3 flex flex-1 flex-col gap-2">
                <div className="flex flex-1 min-h-32 flex-col justify-center rounded-3xl bg-white dark:bg-slate-800 p-3 shadow-md">
                  <p className="text-sm font-black uppercase tracking-wide text-slate-400 dark:text-slate-400">
                    Average
                  </p>
                  <p className="break-words text-4xl font-black text-rose-500 md:text-6xl">
                    {isShotsQuestion && shotAverage >= 10.5
                      ? "Alcohol Poisoning"
                      : shotAverage.toFixed(1)}
                  </p>
                  {isShotsQuestion && (
                    <p className="mt-2 font-bold text-slate-500 dark:text-slate-400">shots</p>
                  )}
                </div>

                {room.current_result_uncovered && (
                  <div className="mt-2 space-y-2">
                    {shotVotes.map(
                      (vote) => (
                        <div
                          key={vote.playerId}
                          className="flex items-center justify-between rounded-3xl bg-white dark:bg-slate-800 px-3 py-2 shadow-md"
                        >
                          <span className="flex items-center gap-2 font-black text-slate-800 dark:text-slate-100">
                            <PlayerAvatar name={vote.voter} src={avatarUrls[vote.playerId]} size="sm" />
                            {vote.voter}
                          </span>
                          <span className="text-2xl font-black text-rose-500">
                            {displayScaleValue(vote.value)}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            )}

            {room.current_question_type ===
              "most_likely" && (
              <div ref={rankingStageRef} className="mt-3">
                {rankingReady && revealedRankingCount > Math.max(0, rankingResults.length - 3) && (
                  <div data-reveal-front className="mb-3 grid grid-cols-3 items-end gap-2 pt-8">
                    {[2, 1, 3].map(place => {
                      const result = rankingResults[place - 1];
                      const visible = result && revealedRanking.some(r => r.playerId === result.playerId);
                      if (!result) return <div key={place} />;
                      return (
                        <div key={place} aria-hidden={!visible} className={`relative min-w-0 ${visible ? "" : "invisible"}`}>
                          {visible && place === 1 && <CelebrationBurst kind="stars" triggerKey={`${room.id}:${room.current_round}:${result.playerId}:winner`} />}
                          <div className={visible ? "podium-player" : ""}>
                          <div className="relative mx-auto flex w-fit justify-center">
                            {place === 1 && <Crown className="absolute -top-7 left-1/2 h-8 w-8 -translate-x-1/2 -rotate-12 fill-amber-400 text-amber-700" />}
                            <PlayerAvatar name={result.name} src={avatarUrls[result.playerId]} size="md" />
                          </div>
                          <p className="mt-1 break-words text-sm font-black text-slate-800 dark:text-slate-100">{result.name}</p>
                          <p className="mb-1 text-xs font-bold text-slate-600 dark:text-slate-300">Avg. #{result.averagePlacement.toFixed(1)}</p>
                          </div>
                          <div className={`${visible ? "podium-rise" : ""} flex items-start justify-center rounded-t-xl pt-3 text-2xl font-black text-slate-900 shadow-md ${place === 1 ? "h-28 bg-gradient-to-b from-yellow-300 to-amber-500" : place === 2 ? "h-20 bg-gradient-to-b from-slate-200 to-slate-400" : "h-14 bg-gradient-to-b from-orange-200 to-orange-400"}`}>
                            #{place}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="space-y-2">
                  {rankingReady && rankingResults.slice(3).map((result, index) => {
                    if (!revealedRanking.some(r => r.playerId === result.playerId)) return null;
                    const placement = index + 4;
                    return (
                      <div key={result.playerId} data-reveal-front className="party-rank-land relative rounded-3xl bg-white p-3 shadow-lg dark:bg-slate-800">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-sky-400 to-blue-500 text-lg font-black text-white sm:h-12 sm:w-12 sm:text-xl">{placement}</div>
                          <div className="shrink-0"><PlayerAvatar name={result.name} src={avatarUrls[result.playerId]} size="md" /></div>
                          <div className="min-w-0 flex-1 text-left">
                            <p className="text-xs font-black uppercase tracking-wide text-slate-700 dark:text-slate-300 sm:text-sm">Rank #{placement}</p>
                            <p className="mt-1 break-words text-lg font-black leading-tight text-slate-900 dark:text-slate-100 sm:text-2xl">{result.name}</p>
                          </div>
                        </div>
                        <p className="mt-1 text-right text-sm font-black text-violet-900 dark:text-violet-300 sm:text-base">Avg. #{result.averagePlacement.toFixed(1)}</p>
                      </div>
                    );
                  })}
                </div>

                {room.current_result_uncovered &&
                  rankingRevealComplete && (
                    <div className="mt-3 space-y-2">
                      <p className="text-lg font-black text-slate-700 dark:text-slate-200">
                        Individual Rankings
                      </p>

                      {rankingReveals.map((reveal) => (
                        <div
                          key={reveal.playerId}
                          className="rounded-3xl bg-white dark:bg-slate-800 p-3 text-left shadow-md"
                        >
                          <div className="flex items-center gap-2 font-black text-pink-600">
                            <PlayerAvatar name={reveal.voter} src={avatarUrls[reveal.playerId]} size="sm" />
                            {reveal.voter}
                          </div>

                          <p className="mt-2 font-bold text-slate-600 dark:text-slate-300">
                            {reveal.ranking.join(" → ")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            )}


          </>
        )}

        {room.game_phase ===
          "finished" && (
          <>
            <h1 className="mt-3 text-5xl font-black text-slate-800 dark:text-slate-100">
              Party Complete!
            </h1>

            <p className="mt-2 text-lg font-bold text-sky-700 dark:text-sky-300">
              You completed all{" "}
              {totalRounds} Party
              Mode rounds.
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

          {room.game_phase === "question" && room.current_question_type === "how_many_shots" && !selectedAnswer && (
                <button
                  type="button"
                  onClick={() =>
                    submitAnswer(
                      String(shotValue)
                    )
                  }
                  disabled={
                    Boolean(
                      selectedAnswer
                    ) || isSubmitting
                  }
                  className="mt-3 w-full rounded-3xl bg-gradient-to-r from-rose-400 to-pink-500 px-4 py-3 text-xl font-black text-white shadow-lg transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Lock In{" "}
                  {displayScaleValue(shotValue)}
                </button>
          )}
          {room.game_phase === "question" && room.current_question_type === "most_likely" && !selectedAnswer && (
                <button
                  type="button"
                  onClick={() =>
                    submitAnswer(
                      JSON.stringify(
                        ranking
                      )
                    )
                  }
                  disabled={
                    Boolean(
                      selectedAnswer
                    ) ||
                    isSubmitting ||
                    ranking.length !==
                      players.length
                  }
                  className="mt-3 w-full rounded-3xl bg-gradient-to-r from-violet-400 to-purple-500 px-4 py-3 text-xl font-black text-white shadow-lg transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Submit Ranking
                </button>
          )}
          
          {room.game_phase === "results" && !room.trophy_phase && (
            <>
            {isHost ? (
              <button
                type="button"
                onClick={nextQuestion}
                disabled={
                  isAdvancing ||
                  (
                    room.current_question_type === "most_likely" &&
                    !rankingRevealComplete
                  )
                }
                className="mt-3 w-full rounded-3xl bg-gradient-to-r from-emerald-400 to-green-400 px-4 py-3 text-xl font-black text-white shadow-lg transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center justify-center gap-3">
                  {room.current_question_type === "most_likely" &&
                  !rankingRevealComplete
                    ? "Revealing..."
                    : isAdvancing
                      ? "Loading..."
                      : room.current_round >= totalRounds
                        ? "Finish Party Mode"
                        : "Next Question"}
                  <ArrowRight className="h-6 w-6" />
                </span>
              </button>
            ) : (
              <p className="mt-3 text-lg font-bold text-sky-700 dark:text-sky-300">
                Waiting for the host
                to continue...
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