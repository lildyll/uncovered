import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomInt, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

function authorized(request: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD;
  const actual = request.headers.get("x-admin-password");
  if (!expected || !actual) return false;
  const a = Buffer.from(actual), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anon || !service) throw new Error("Missing server Supabase configuration.");
    if (!token) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await auth.auth.getUser(token);
    if (error || !data.user) return NextResponse.json({ error: "Invalid session." }, { status: 401 });
    const body = await request.json();
    const { mode, bots, rounds, turns, speed, outcome, reveal, questionType } = body || {};
    const imposterRole=body?.imposterRole??"random", accusationOutcome=body?.accusationOutcome??"random";
    const trustBehavior=body?.trustBehavior??"random";
    const passBehavior=body?.passBehavior??"random";
    const rouletteOutcome = body?.rouletteOutcome ?? "random";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (!["random","trust","protect","one","mixed"].includes(trustBehavior)||!["random","pass","heat","answer"].includes(passBehavior)||!["random","self","bot"].includes(imposterRole)||!["random","correct","incorrect"].includes(accusationOutcome)||!["random","red","black","green"].includes(rouletteOutcome) || !name || name.length > 30 || /^bot \d+$/i.test(name) ||
        !["spicy","party","on_the_spot","busted","wheel_of_secrets","red_or_black", "undercover", "pass_that", "trust_fall"].includes(mode) ||
        !Number.isInteger(bots) || bots < 2 || bots > 19 ||
        ![5,10,15,20].includes(rounds) || ![1,2,3].includes(turns) ||
        !["instant","random","slow","simultaneous"].includes(speed) ||
        !["random","unanimous","split"].includes(outcome) ||
        !["normal","uncovered","anonymous"].includes(reveal) ||
        !["random","spicy","most_likely","how_many_shots","would_you_rather","never_have_i_ever"].includes(questionType)) {
      return NextResponse.json({ error: "Invalid Test Lab settings." }, { status: 400 });
    }
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = String(randomInt(10000)).padStart(4, "0");
      const { data: created, error: createError } = await admin.rpc("test_create_room", {
        p_code: code, p_user: data.user.id, p_name: name, p_mode: mode,
        p_bots: bots, p_rounds: rounds, p_turns: turns,
        p_config: { speed, outcome, reveal, questionType, rouletteOutcome, imposterRole, accusationOutcome, passBehavior, trustBehavior },
      });
      if (!createError) return NextResponse.json(created);
      if (createError.code !== "23505" || !/code/i.test(createError.message)) throw new Error(createError.message);
    }
    throw new Error("Could not allocate a room code. Try again.");
  } catch (caught) {
    return NextResponse.json({ error: caught instanceof Error ? caught.message : "Could not create test room." }, { status: 500 });
  }
}
