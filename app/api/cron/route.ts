import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET() {
  try {
    // Ping the database to make sure it's alive
    const { count, error } = await supabase
      .from("waitlist")
      .select("*", { count: "exact", head: true });

    if (error) throw error;

    return NextResponse.json({
      status: "connected",
      message: "Knoc8 is alive and healthy 🟢",
      waitlist_users: count || 0,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    // Log it, but never send Supabase's raw error (it can be an HTML page).
    console.error(`cron: ping failed ${err instanceof Error ? err.message.slice(0, 120) : ""}`);
    return NextResponse.json(
      { status: "error", message: "Database did not answer" },
      { status: 503 }
    );
  }
}