import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import {
  db,
  profiles,
  authSessions,
  authAccounts,
  authVerifications,
  authTwoFactors,
} from "@icrowd/database";
import { sendEmail } from "@/lib/email";
import { baseTemplate, button } from "@/lib/email-templates/base";
import { isStaffCodeSignIn, isStaffRole, staff2faRequired, staffSessionAllowed } from "@/lib/staff-2fa";

const baseURL =
  process.env.BETTER_AUTH_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "http://localhost:3000";

const isProd = process.env.NODE_ENV === "production";
const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
);
/** Verified email is required in production unless explicitly disabled. */
const requireEmailVerification =
  (process.env.AUTH_REQUIRE_EMAIL_VERIFICATION ?? (isProd ? "true" : "false")) === "true";

function authEmail(opts: { to: string; subject: string; heading: string; body: string; label: string; url: string }) {
  void sendEmail({
    to: opts.to,
    subject: opts.subject,
    html: baseTemplate(`
      <h1 style="margin:0 0 12px;color:#111827;font-size:22px;font-weight:700;">${opts.heading}</h1>
      <p style="margin:0 0 20px;color:#6b7280;font-size:15px;">${opts.body}</p>
      ${button(opts.label, opts.url)}
      <p style="margin:20px 0 0;color:#9ca3af;font-size:12px;">If you did not request this, you can ignore this email.</p>
    `),
  })
    .then((r) => {
      if (!r.ok) console.error("[auth email]", r.error);
    })
    .catch((err) => console.error("[auth email]", err));
}

/** Tells a staff member their admin account was just signed in to, so a stranger's sign-in gets noticed. */
function staffSignInAlert(to: string, ip: string | null, userAgent: string | null) {
  const when = new Date().toLocaleString("en-GB", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  void sendEmail({
    to,
    subject: "New sign-in to iCrowd admin",
    html: baseTemplate(`
      <h1 style="margin:0 0 12px;color:#111827;font-size:22px;font-weight:700;">New admin sign-in</h1>
      <p style="margin:0 0 16px;color:#6b7280;font-size:15px;">Your iCrowd admin account was just signed in to with your authenticator code.</p>
      <p style="margin:0 0 4px;color:#374151;font-size:14px;"><strong>When:</strong> ${esc(when)} (Sri Lanka time)</p>
      <p style="margin:0 0 4px;color:#374151;font-size:14px;"><strong>IP address:</strong> ${esc(ip ?? "unknown")}</p>
      <p style="margin:0 0 20px;color:#374151;font-size:14px;"><strong>Device:</strong> ${esc((userAgent ?? "unknown").slice(0, 160))}</p>
      <p style="margin:0;color:#b91c1c;font-size:14px;">Not you? Change your password straight away and tell the store owner.</p>
    `),
  })
    .then((r) => {
      if (!r.ok) console.error("[staff sign-in alert]", r.error);
    })
    .catch((err) => console.error("[staff sign-in alert]", err));
}

export const auth = betterAuth({
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: profiles,
      session: authSessions,
      account: authAccounts,
      verification: authVerifications,
      twoFactor: authTwoFactors,
    },
  }),
  advanced: {
    database: { generateId: "uuid" },
    // nginx overwrites X-Real-IP with the visitor's address (scripts/setup-nginx-reverse-proxy.sh), so it can't be faked.
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
  },
  user: {
    fields: { name: "fullName", image: "avatarUrl" },
    additionalFields: {
      phone: { type: "string", required: false },
      role: { type: "string", required: false, defaultValue: "customer", input: false },
      isActive: { type: "boolean", required: false, defaultValue: true, input: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification,
    sendResetPassword: async ({ user, url }) => {
      authEmail({
        to: user.email,
        subject: "Reset your iCrowd password",
        heading: "Reset your password",
        body: "Click the button below to choose a new password. The link expires in 1 hour.",
        label: "Reset password",
        url,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      authEmail({
        to: user.email,
        subject: "Verify your iCrowd email",
        heading: "Confirm your email address",
        body: `Hi ${user.name || "there"}, confirm your email to finish setting up your iCrowd account.`,
        label: "Verify email",
        url,
      });
    },
  },
  socialProviders: googleConfigured
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        },
      }
    : {},
  account: {
    accountLinking: { enabled: true, trustedProviders: ["google"] },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session, ctx) => {
          const [u] = await db
            .select({ isActive: profiles.isActive, role: profiles.role })
            .from(profiles)
            .where(eq(profiles.id, session.userId));
          if (u && !u.isActive) return false;
          if (u && isStaffRole(u.role)) {
            // Staff may only sign in through password + authenticator code (Google sign-in etc. would skip the code).
            if (!staffSessionAllowed(ctx?.path)) return false;
          }
          return { data: session };
        },
        after: async (session, ctx) => {
          if (!isStaffCodeSignIn(ctx?.path)) return;
          const [u] = await db
            .select({ email: profiles.email, role: profiles.role })
            .from(profiles)
            .where(eq(profiles.id, session.userId));
          if (!u || !isStaffRole(u.role)) return;
          staffSignInAlert(u.email, session.ipAddress ?? null, session.userAgent ?? null);
        },
      },
    },
  },
  plugins: [
    // Authenticator-app codes. Only staff are made to set it up (see admin-auth.ts); 5 wrong codes end the attempt.
    // Left out under `next dev`, so the password alone signs staff in.
    ...(staff2faRequired() ? [twoFactor({ issuer: "iCrowd Admin" })] : []),
    nextCookies(),
  ],
});

export const googleAuthEnabled = googleConfigured;
