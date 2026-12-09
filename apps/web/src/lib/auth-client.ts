"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, twoFactorClient } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth";

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields<typeof auth>(),
    // A staff password on any sign-in page continues to the code step on the admin login.
    twoFactorClient({
      onTwoFactorRedirect() {
        window.location.href = "/admin/login?step=code";
      },
    }),
  ],
});
