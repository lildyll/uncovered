"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FlaskConical, ShieldCheck, ArrowRight } from "lucide-react";
import { ensureAnonymousUser } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

const field = "mt-1 w-full rounded-xl bg-white p-3 font-bold text-slate-800 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700";
export default function TestLabPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [name, setName] = useState("Dyll");
  const [trustBehavior,setTrustBehavior]=useState("random");
  const [passBehavior,setPassBehavior]=useState("random");
  const [rouletteOutcome,setRouletteOutcome]=useState("random");
  const [mode, setMode] = useState("party");
  const [bots, setBots] = useState(8);
  const [imposterRole,setImposterRole]=useState("random");
  const [accusationOutcome,setAccusationOutcome]=useState("random");
  const [rounds, setRounds] = useState(5);
  const [turns, setTurns] = useState(1);
  const [speed, setSpeed] = useState("random");
  const [outcome, setOutcome] = useState("random");
  const [reveal, setReveal] = useState("normal");
  const [questionType, setQuestionType] = useState("random");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function unlock(candidatePassword: string) {
    if (!candidatePassword) return;
    setAuthenticating(true);
    setError("");
    try {
      const response = await fetch("/api/admin/questions", {
        headers: { "x-admin-password": candidatePassword },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not verify password.");
      setPassword(candidatePassword);
      setAuthorized(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not verify password.");
    } finally {
      setAuthenticating(false);
    }
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      await ensureAnonymousUser();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sign in failed.");
      const response = await fetch("/api/admin/test-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password, Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ name, mode, bots, rounds, turns, speed, rouletteOutcome, imposterRole, accusationOutcome, passBehavior, trustBehavior, outcome: mode === "on_the_spot" ? "random" : outcome, reveal, questionType: mode === "party" ? questionType : "random" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create test room.");
      router.push(`/host/${result.code}?name=${encodeURIComponent(name.trim())}&playerId=${encodeURIComponent(result.playerId)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create test room.");
    } finally { setBusy(false); }
  }

  if (!authorized) {
    return <main className="fixed inset-0 z-[60] flex min-h-dvh items-center justify-center bg-gradient-to-br from-sky-300 via-sky-200 to-cyan-100 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950">
      <form
        onSubmit={event => {
          event.preventDefault();
          if (!authenticating) void unlock(password);
        }}
        aria-busy={authenticating}
        className="w-full max-w-md"
      >
        <label htmlFor="test-lab-password" className="sr-only">Admin password</label>
        <input
          id="test-lab-password"
          required
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={event => setPassword(event.target.value)}
          placeholder="Password"
          disabled={authenticating}
          className="w-full rounded-2xl bg-white px-5 py-4 font-bold text-slate-800 shadow-xl outline-none ring-sky-300 focus:ring-4 disabled:opacity-70 dark:bg-slate-800 dark:text-slate-100"
        />
        <button type="submit" className="sr-only">Unlock Test Lab</button>
        {error && <p role="alert" className="mt-3 text-center font-bold text-red-600 dark:text-red-300">{error}</p>}
      </form>
    </main>;
  }

  return <main className="min-h-dvh bg-gradient-to-br from-sky-300 via-sky-200 to-cyan-100 p-4 pt-16 text-slate-800 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 dark:text-slate-100">
    <form onSubmit={create} className="mx-auto max-w-lg space-y-4 rounded-3xl bg-white/90 p-5 shadow-xl dark:bg-slate-900">
      <Link href="/admin" className="text-sm font-bold text-sky-700 dark:text-sky-300">Back to admin</Link>
      <h1 className="flex items-center gap-2 text-2xl font-black"><FlaskConical className="text-amber-500"/> Uncovered Test Lab</h1>
      <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">Create a private room and play normally while bots submit real answers. Keep the host tab open.</p>
      <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
        <label className="block font-bold">Your name<input required maxLength={30} value={name} onChange={e=>setName(e.target.value)} className={field}/></label>
        <label className="block font-bold">Game<select value={mode} onChange={e=>{setMode(e.target.value);if(e.target.value==="red_or_black")setRounds(15);if(e.target.value==="pass_that"||e.target.value==="trust_fall")setTurns(2);}} className={field}><option value="trust_fall">Trust Fall</option><option value="pass_that">Pass That!</option><option value="undercover">Undercover</option><option value="party">Party Mode</option><option value="spicy">Spicy</option><option value="wheel_of_secrets">Wheel of Secrets</option><option value="red_or_black">Red or Black</option><option value="busted">Busted</option><option value="on_the_spot">On the Spot</option></select></label>
        <label className="block font-bold">Simulated players: {bots} <span className="text-sm font-medium">({bots+1} total)</span><input className="mt-2 h-8 w-full accent-blue-500" type="range" min={2} max={19} value={bots} onChange={e=>setBots(Number(e.target.value))}/></label>
        {(mode==="on_the_spot" || mode==="wheel_of_secrets" || mode==="pass_that" || mode==="trust_fall") ? <label className="block font-bold">{(mode==="pass_that"||mode==="trust_fall")?"Questions per player":"Turns per player"}<select value={turns} onChange={e=>setTurns(Number(e.target.value))} className={field}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label> : <label className="block font-bold">Rounds<select value={rounds} onChange={e=>setRounds(Number(e.target.value))} className={field}>{[5,10,15,20].map(n=><option key={n}>{n}</option>)}</select></label>}
        <label className="block font-bold">Bot speed<select value={speed} onChange={e=>setSpeed(e.target.value)} className={field}><option value="instant">Instant</option><option value="random">Random (0.8–4 seconds)</option><option value="slow">Slow (5–12 seconds)</option><option value="simultaneous">Simultaneous (2 seconds)</option></select></label>
        {mode==="party" && <label className="block font-bold">Question type<select value={questionType} onChange={e=>setQuestionType(e.target.value)} className={field}><option value="random">Normal mix</option><option value="most_likely">Ranking / podium</option><option value="how_many_shots">Slider</option><option value="would_you_rather">Would You Rather</option><option value="never_have_i_ever">Never Have I Ever</option><option value="spicy">Spicy</option></select><span className="mt-1 block text-xs font-medium">Forced types repeat until the game ends; the question pool must contain enough unused questions.</span></label>}
        {mode==="trust_fall" && <label className="block font-bold">Bot behavior<select value={trustBehavior} onChange={e=>setTrustBehavior(e.target.value)} className={field}><option value="random">Random</option><option value="trust">Always Trust</option><option value="protect">Always Protect</option><option value="one">One Betrayer</option><option value="mixed">Mixed</option></select><span className="mt-1 block text-xs font-medium">Choose Trust yourself to test Perfect Trust or One Betrayer; choose Protect with Always Protect to test Mutual Betrayal.</span></label>}
        {mode==="pass_that" && <label className="block font-bold">Bot behavior<select value={passBehavior} onChange={e=>setPassBehavior(e.target.value)} className={field}><option value="random">Random</option><option value="pass">Always pass if possible (full circle test)</option><option value="heat">Pass until burning, then answer</option><option value="answer">Always answer</option></select><span className="mt-1 block text-xs font-medium">For a full circle, use your own pass too. Bots cannot spend passes they do not have.</span></label>}
        {mode==="undercover" && <><label>Imposter role<select className={field} value={imposterRole} onChange={e=>setImposterRole(e.target.value)}>{["random","self","bot"].map(x=><option key={x}>{x}</option>)}</select></label><label>Bot accusations<select className={field} value={accusationOutcome} onChange={e=>setAccusationOutcome(e.target.value)}>{["random","correct","incorrect"].map(x=><option key={x}>{x}</option>)}</select></label></>}
        {mode==="red_or_black" && <label className="block font-bold">Force roulette outcome<select value={rouletteOutcome} onChange={e=>setRouletteOutcome(e.target.value)} className={field}>{["random","red","black","green"].map(c=><option key={c}>{c}</option>)}</select></label>}
        {mode!=="red_or_black" && mode!=="on_the_spot" && mode!=="busted" && mode!=="wheel_of_secrets" && mode!=="pass_that" && mode!=="trust_fall" && <label className="block font-bold">Two-choice results<select value={outcome} onChange={e=>setOutcome(e.target.value)} className={field}><option value="random">Random</option><option value="unanimous">Unanimous (bots match your answer)</option><option value="split">Split (as evenly as possible)</option></select><span className="mt-1 block text-xs font-medium">Forced results wait for your vote. Exact ties require an even total player count.</span></label>}
        {mode!=="pass_that" && mode!=="trust_fall" && <label className="block font-bold">Uncovered rounds<select value={reveal} onChange={e=>setReveal(e.target.value)} className={field}><option value="normal">Normal settings</option><option value="uncovered">Every round</option><option value="anonymous">None</option></select></label>}
      </fieldset>
      <p className="flex items-center gap-2 rounded-xl bg-emerald-100 p-3 text-sm font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"><ShieldCheck className="shrink-0"/> Test games never enter game history.</p>
      {error && <p role="alert" className="font-bold text-red-600 dark:text-red-300">{error}</p>}
      <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 p-4 text-xl font-black text-white disabled:opacity-50">{busy?"Creating...":"Create Test Room"}<ArrowRight/></button>
    </form>
  </main>;
}
