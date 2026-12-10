"use client";

import { useEffect, useRef, useState } from "react";
import { uploadPlayerAvatar } from "@/lib/avatar-upload";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { User, ArrowRight, Camera, X, ChartNoAxesColumnIncreasing } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ensureAnonymousUser } from "@/lib/auth";
import UncoveredLogo from "@/components/UncoveredLogo";

function HomeAvatarPicker({
  file,
  onChange,
  disabled,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(selected.type) ||
      selected.size > 10 * 1024 * 1024
    ) {
      window.alert("Choose a JPG, PNG, or WebP image under 10 MB.");
      return;
    }

    onChange(selected);
  }

  return (
    <div className="mb-3 flex flex-col items-center gap-2">
      <div className="relative">
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          aria-label={file ? "Change profile photo" : "Add profile photo"}
          title={file ? "Change photo" : "Add photo"}
          className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg transition hover:scale-105 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700"
        >
          {preview ? (
            <img src={preview} alt="Selected profile photo" className="h-full w-full object-cover" />
          ) : (
            <Camera className="h-11 w-11" aria-hidden="true" />
          )}
        </button>

        {file && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            aria-label="Remove profile photo"
            title="Remove photo"
            className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-red-500 text-white shadow-md transition hover:bg-red-600 disabled:opacity-60 dark:border-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>
      <p className="text-sm font-bold text-sky-700 dark:text-sky-300">
        {/*file ? "Tap photo to change" : "Tap to add a photo (optional)"*/}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled}
        onChange={choosePhoto}
        className="hidden"
        aria-label="Choose profile photo"
      />
    </div>
  );
}

const ROOM_CODE_LENGTH = 4;

function isLocalhost() {
  const hostname = window.location.hostname.toLowerCase();
  return hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]" ||
    hostname === "0.0.0.0";
}

function makeRoomCode() {
  let code = "";

  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += Math.floor(Math.random() * 10).toString();
  }

  return code;
}

export default function Home() {
  const router = useRouter();

  const [playerName, setPlayerName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [error, setError] = useState("");

  const [isJoining, setIsJoining] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [popup, setPopup] = useState<"name" | "code" | null>(null);
  const [draftName, setDraftName] = useState("");
  const [afterName, setAfterName] = useState<"create" | "join" | null>(null);
  const busy = isCreating || isJoining;

  function resetViewport() {
    // Dismiss the mobile keyboard.
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    window.scrollTo(0, 0);

    // Allow Safari time to finish closing the keyboard.
    window.setTimeout(() => {
      window.scrollTo(0, 0);
    }, 100);

    window.setTimeout(() => {
      window.scrollTo(0, 0);
    }, 350);
  }

  function openName(next: "create" | "join" | null = null) {
    setDraftName(playerName);
    setAfterName(next);
    setError("");
    setPopup("name");
  }

  function openJoin() {
    setError("");
    if (!playerName.trim()) { openName("join"); return; }
    setJoinCode("");
    setPopup("code");
  }

  function closePopup() {
    if (busy) return;
    resetViewport();
    setPopup(null);
    setAfterName(null);
    setError("");
  }

  useEffect(() => {
    if (!popup) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        resetViewport();
        setPopup(null);
        setAfterName(null);
        setError("");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popup, busy]);

  function confirmName() {
    const name = draftName.trim();
    if (!name) return;
    setPlayerName(name);
    if (afterName !== "join") {
      resetViewport();
    }
    setError("");
    setPopup(afterName === "join" ? "code" : null);
    if (afterName === "join") setJoinCode("");
    if (afterName === "create") void createRoom(name);
    setAfterName(null);
  }

  async function createRoom(name = playerName.trim()) {
    if (busy) return;

    setError("");

    if (!name.trim()) {
      openName("create");
      return;
    }

    setIsCreating(true);
    
    try {
      const user = await ensureAnonymousUser();
      const code = makeRoomCode();
      const photoPath = avatarFile ? await uploadPlayerAvatar(user.id, avatarFile) : null;

      const { data: room, error: roomError } = await supabase
      .from("rooms")
      .insert({
        code,
        host_user_id: user.id,
        // The database history trigger skips rooms without a history session id.
        ...(isLocalhost() ? { history_session_id: null } : {}),
      })
      .select("id")
      .single();

      if (roomError || !room) {
        setError(roomError?.message || "Could not create room.");
        return;
      }

      const { data: player, error: playerError } = await supabase
        .from("players")
        .insert({
          room_id: room.id,
          name: name,
          user_id: user.id,
          photo_path: photoPath,
        })
        .select("id")
        .single();

      if (playerError || !player) {
        setError(playerError?.message || "Could not add host.");
        return;
      }

      const { error: hostError } = await supabase
        .from("rooms")
        .update({
          host_player_id: player.id,
        })
        .eq("id", room.id)
        .eq("host_user_id", user.id);

      if (hostError) {
        throw new Error(hostError.message);
      }

      router.push(
        `/host/${code}?name=${encodeURIComponent(name)}&playerId=${player.id}`
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create room.");
    } finally {
      setIsCreating(false);
    }
  }

  async function joinRoom() {
    if (busy) return;

    setError("");

    const cleanCode = joinCode.replace(/\D/g, "");

    if (!cleanCode || !playerName.trim()) {
      setError("Enter your name and a room code.");
      return;
    }

    if (cleanCode.length !== ROOM_CODE_LENGTH) {
      setError(`Room codes must be ${ROOM_CODE_LENGTH} digits.`);
      return;
    }

    resetViewport();
    setIsJoining(true);

    try {
      const user = await ensureAnonymousUser();
      const photoPath = avatarFile ? await uploadPlayerAvatar(user.id, avatarFile) : null;
      const { data: room, error: roomError } = await supabase
        .from("rooms")
        .select("id, game_started")
        .eq("code", cleanCode)
        .maybeSingle();

      if (roomError) {
        setError(roomError.message);
        return;
      }

      if (!room) {
        setError("Room not found.");
        return;
      }

      if (room.game_started) {
        setError("That game has already started.");
        return;
      }

      const { data: player, error: playerError } = await supabase
        .from("players")
        .insert({
          room_id: room.id,
          name: playerName,
          user_id: user.id,
          photo_path: photoPath,
        })
        .select("id")
        .single();

      if (playerError || !player) {
        setError(
          playerError?.message || "Could not join room."
        );
        return;
      }

      router.push(
        `/room/${cleanCode}?name=${encodeURIComponent(
          playerName.trim()
        )}&playerId=${player.id}`
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not join room.");
    } finally {
      setIsJoining(false);
    }
  }

  return (
    <main className="min-h-dvh overflow-hidden bg-gradient-to-br from-sky-300 dark:from-slate-950 via-sky-200 dark:via-slate-900 to-cyan-100 dark:to-indigo-950 flex flex-col items-center px-6 pt-2 pb-6 relative">
      <div className="absolute top-20 left-10 w-32 h-32 bg-white/20 dark:bg-white/10 rounded-full blur-2xl" />
      <div className="absolute bottom-10 right-10 w-40 h-40 bg-cyan-200/30 rounded-full blur-3xl" />
      <div className="absolute top-1/3 right-0 w-24 h-24 bg-white/20 dark:bg-white/10 rounded-full blur-2xl" />

      <Link href="/log" aria-label="View Uncovered statistics" title="Game statistics" className="fixed bottom-4 left-4 z-50 rounded-full border border-white/30 bg-white/80 p-3 text-slate-700 shadow-lg backdrop-blur-md transition hover:scale-105 dark:bg-slate-800 dark:text-sky-300"><ChartNoAxesColumnIncreasing className="h-5 w-5" /></Link>
      <div className="mt-0 mb-12 relative z-10">
        <UncoveredLogo />
      </div>

      <div className="relative z-10 w-full max-w-md rounded-[36px] bg-white/70 dark:bg-slate-900/85 backdrop-blur-md border border-white/50 dark:border-slate-600/60 shadow-2xl p-6 md:p-8">
        <div className="mb-5 rounded-3xl bg-white p-4 shadow-md dark:bg-slate-800">
          <HomeAvatarPicker file={avatarFile} onChange={setAvatarFile} disabled={busy} />
          <button type="button" disabled={busy} onClick={() => openName()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-50 px-3 py-3 text-lg font-black text-slate-700 dark:bg-slate-700 dark:text-slate-100">
            <User className="h-5 w-5 shrink-0 text-emerald-500" />
            <span className="min-w-0 break-all">{playerName || "Enter your name"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void createRoom()}
          disabled={isCreating || isJoining}
          className="group w-full rounded-3xl bg-gradient-to-r from-blue-500 to-sky-400 py-5 text-2xl font-bold text-white shadow-lg transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
        >
          <span className="flex items-center justify-center gap-3">
            {isCreating ? "Creating..." : "Create Room"}
            {!isCreating && (
              <ArrowRight className="h-6 w-6 transition group-hover:translate-x-1" />
            )}
          </span>
        </button>

        <div className="my-4 flex items-center gap-4">
          <div className="h-[1px] flex-1 bg-sky-200" />
          <p className="text-sm font-semibold tracking-wide text-sky-500 dark:text-sky-300">
            OR JOIN A ROOM
          </p>
          <div className="h-[1px] flex-1 bg-sky-200" />
        </div>

        <button
          type="button"
          onClick={openJoin}
          disabled={isJoining || isCreating}
          className="group w-full rounded-3xl bg-gradient-to-r from-emerald-400 to-green-400 py-5 text-2xl font-bold text-white shadow-lg transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
        >
          <div className="flex items-center justify-center gap-3">
            {isJoining ? "Joining..." : "Join Room"}

            {!isJoining && (
              <ArrowRight className="h-6 w-6 transition group-hover:translate-x-1" />
            )}
          </div>
        </button>

        {error && !popup && (
          <p className="mt-4 text-center font-medium text-red-500">{error}</p>
        )}

        <p className="mt-5 text-center text-sm font-medium text-sky-600 dark:text-sky-300">
          Let's get uncovered!
        </p>
      </div>
      {popup && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={closePopup}>
          <section role="dialog" aria-modal="true" aria-labelledby="home-popup-title"
            onClick={event => event.stopPropagation()}
            className="relative my-auto w-full max-w-sm rounded-[32px] bg-white p-6 text-center shadow-2xl dark:bg-slate-800">
            <button type="button" onClick={closePopup} disabled={busy} aria-label="Close popup"
              className="absolute right-3 top-3 rounded-xl bg-slate-100 p-2 text-slate-600 dark:bg-slate-700 dark:text-slate-200">
              <X className="h-5 w-5" />
            </button>
            {popup === "name" ? (
              <form onSubmit={event => { event.preventDefault(); confirmName(); }}>
                <User className="mx-auto mb-3 h-8 w-8 text-emerald-500" />
                <h2 id="home-popup-title" className="text-2xl font-black text-slate-800 dark:text-white">Enter your name</h2>
                <input autoFocus value={draftName} onChange={event => setDraftName(event.target.value)}
                  aria-label="Your name" autoComplete="nickname" placeholder="Your name"
                  className="mt-5 w-full rounded-2xl bg-sky-50 px-3 py-4 text-center text-2xl font-black text-blue-600 outline-none focus:ring-2 focus:ring-blue-400 dark:bg-slate-700 dark:text-sky-300" />
                <button type="submit" disabled={!draftName.trim() || busy}
                  className="mt-5 w-full rounded-2xl bg-blue-500 py-4 text-xl font-black text-white disabled:opacity-50">Confirm</button>
              </form>
            ) : (
              <form onSubmit={event => { event.preventDefault(); void joinRoom(); }}>
                <h2 id="home-popup-title" className="mt-2 text-sm font-black uppercase tracking-wide text-sky-600 dark:text-sky-300">Enter room code</h2>
                <div className="mt-4 rounded-3xl bg-sky-50 p-3 shadow-inner dark:bg-slate-900">
                  <input autoFocus type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off"
                    aria-label="Room code" value={joinCode} disabled={busy}
                    onChange={event => { setJoinCode(event.target.value.replace(/\\D/g, "").slice(0, ROOM_CODE_LENGTH)); setError(""); }}
                    placeholder={"–".repeat(ROOM_CODE_LENGTH)}
                    className="w-full bg-transparent text-center text-5xl font-black tracking-widest text-blue-500 outline-none placeholder:text-blue-200 focus-visible:ring-2 focus-visible:ring-blue-400 dark:text-blue-400 dark:placeholder:text-slate-600" />
                </div>
                {error && <p role="alert" className="mt-3 font-bold text-red-500">{error}</p>}
                <button type="submit" disabled={busy || joinCode.length !== ROOM_CODE_LENGTH}
                  className="mt-5 w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-green-500 py-4 text-xl font-black text-white disabled:opacity-50">
                  {isJoining ? "Joining..." : "Join Room"}
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
}