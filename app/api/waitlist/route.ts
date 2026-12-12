import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// What the visitor sees. Never Supabase's own error text: when Supabase or
// Cloudflare has a bad moment, that text is a whole HTML error page.
const BUSY = "We couldn't save your email just now. Please try again in a minute.";
const BAD_EMAIL = "Please enter a valid email.";

let client: SupabaseClient | null = null;
function db(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key);
  return client;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A Postgres error code (5 characters, e.g. 23505) is a real answer from the
// database: retrying will not change it. Anything else (an HTML error page, a
// timeout, a 5xx) is a passing problem between us and Supabase.
const isDatabaseAnswer = (code?: string) => !!code && /^[0-9A-Z]{5}$/.test(code);

export async function POST(req: Request) {
  let email = "";
  try {
    const body = await req.json();
    email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  } catch {
    // not JSON: handled as a bad email below
  }
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: BAD_EMAIL }, { status: 400 });
  }

  const supabase = db();
  if (!supabase) {
    console.error("waitlist: Supabase settings are missing");
    return NextResponse.json({ error: BUSY }, { status: 503 });
  }

  // Up to 3 tries: Supabase sometimes answers once with a Cloudflare error page.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const { error } = await supabase.from("waitlist").insert([{ email }]);
      if (!error) return NextResponse.json({ message: "Success" }, { status: 200 });
      if (error.code === "23505") {
        return NextResponse.json({ message: "You're already on the list!" }, { status: 200 });
      }
      // Log a short line only: no email, no HTML page.
      console.error(`waitlist: insert failed (try ${attempt}) code=${error.code || "none"} ${String(error.message).slice(0, 120).replace(/\s+/g, " ")}`);
      if (isDatabaseAnswer(error.code)) break;
    } catch (e) {
      console.error(`waitlist: request failed (try ${attempt}) ${e instanceof Error ? e.message.slice(0, 120) : "unknown"}`);
    }
    if (attempt < 3) await wait(attempt * 600);
  }
  return NextResponse.json({ error: BUSY }, { status: 503 });
}
