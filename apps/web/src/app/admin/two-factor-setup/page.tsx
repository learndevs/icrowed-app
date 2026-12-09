import { redirect } from "next/navigation";
import { getStaffFromSession } from "@/lib/admin-auth";
import { AuthShell } from "@/components/auth/AuthShell";
import { TwoFactorSetup } from "./TwoFactorSetup";

/** Staff must connect an authenticator app before they can use the admin. */
export default async function TwoFactorSetupPage() {
  const staff = await getStaffFromSession({ allowWithout2fa: true });
  if (!staff) redirect("/admin/login?next=/admin");
  if (staff.twoFactorEnabled) redirect("/admin");
  return (
    <AuthShell>
      <TwoFactorSetup email={staff.email} />
    </AuthShell>
  );
}
