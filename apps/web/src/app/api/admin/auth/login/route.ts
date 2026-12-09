import { NextRequest, NextResponse } from "next/server";
import { APIError } from "better-auth/api";
import { db, profiles } from "@icrowd/database";
import { sql } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { publicAdminLoginError } from "@/lib/admin-login-errors";

// shortcut: in-memory, so it resets on restart and is per PM2 process; move to Postgres/Redis if you run several processes.
const FAILS = new Map<string, { count: number; until: number }>();
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60_000;

function blocked(key: string) {
  const f = FAILS.get(key);
  if (f && f.until < Date.now()) FAILS.delete(key);
  return (FAILS.get(key)?.count ?? 0) >= MAX_FAILS;
}
function recordFail(key: string) {
  const f = FAILS.get(key);
  FAILS.set(key, { count: (f && f.until > Date.now() ? f.count : 0) + 1, until: Date.now() + WINDOW_MS });
}

export async function POST(req: NextRequest) {
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };

    if (!email?.trim() || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 },
      );
    }

    // Per visitor IP and per account, so one attacker can't lock a real admin out from elsewhere and vice versa.
    const ip = req.headers.get("x-real-ip") ?? "unknown";
    const keys = [`ip:${ip}`, `email:${email.trim().toLowerCase()}`];
    if (keys.some(blocked)) {
      return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
    }

    const [profile] = await db
      .select({ role: profiles.role, isActive: profiles.isActive })
      .from(profiles)
      .where(sql`lower(${profiles.email}) = ${email.trim().toLowerCase()}`);

    if (
      !profile?.isActive ||
      (profile.role !== "admin" && profile.role !== "operator")
    ) {
      keys.forEach(recordFail);
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    let result;
    try {
      result = await auth.api.signInEmail({
        body: { email: email.trim().toLowerCase(), password },
        headers: req.headers,
      });
    } catch (err) {
      if (err instanceof APIError) {
        keys.forEach(recordFail);
        return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
      }
      throw err;
    }

    keys.forEach((k) => FAILS.delete(k));
    // Password was right; the two-factor plugin set a short-lived cookie and now wants the app code.
    if (result && "twoFactorRedirect" in result && result.twoFactorRedirect) {
      return NextResponse.json({ twoFactor: true, role: profile.role });
    }
    return NextResponse.json({ ok: true, role: profile.role });
  } catch (err) {
    console.error("[POST /api/admin/auth/login]", err);
    return NextResponse.json({ error: publicAdminLoginError(500) }, { status: 500 });
  }
}
