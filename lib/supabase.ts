import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, { global: { fetch: async (input, init) => {
  // Bound reads only; never automatically retry a write with an unknown outcome.
  const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (method !== "GET" && method !== "HEAD") return fetch(input, init);
  const controller = new AbortController();
  const original = init?.signal || (input instanceof Request ? input.signal : undefined);
  const abort = () => controller.abort();
  if (original?.aborted) abort();
  original?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 12000);
  try { return await fetch(input, { ...init, signal: controller.signal }); }
  finally { clearTimeout(timeout); original?.removeEventListener("abort", abort); }
} } });