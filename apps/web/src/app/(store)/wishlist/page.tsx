import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { WishlistView } from "@/components/account/WishlistView";

// Signed-in users get the account layout (with sidebar); guests keep the browser-stored wishlist.
export default async function WishlistPage() {
  if (await getSessionUser()) redirect("/account/wishlist");
  return <WishlistView />;
}
