import {
  LayoutDashboard,
  Package,
  Tag,
  Award,
  ShoppingBag,
  BarChart3,
  Megaphone,
  GalleryHorizontal,
  LayoutGrid,
  UserPlus,
  Ticket,
  Settings,
  Users,
  ShieldCheck,
  Activity,
  Mail,
  PieChart,
  Star,
  FileText,
  Gem,
  Tags,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
};

type NavSection = { title: string; items: NavItem[] };

export const SECTIONS: NavSection[] = [
  {
    title: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/admin/analytics", label: "Analytics", icon: PieChart },
    ],
  },
  {
    title: "Catalog",
    items: [
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/categories", label: "Categories", icon: Tag },
      { href: "/admin/brands", label: "Brands", icon: Award },
      { href: "/admin/inventory", label: "Inventory", icon: BarChart3 },
    ],
  },
  {
    title: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
      { href: "/admin/customers", label: "Customers", icon: Users },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
    ],
  },
  {
    title: "Marketing",
    items: [
      { href: "/admin/hero-slides", label: "Home Carousel", icon: GalleryHorizontal },
      { href: "/admin/gallery", label: "Shop Gallery", icon: LayoutGrid },
      { href: "/admin/offers", label: "Offers & Banners", icon: Megaphone },
      { href: "/admin/blog", label: "Blog & Reviews", icon: FileText },
      { href: "/admin/price-pages", label: "Price Pages", icon: Tags },
      { href: "/admin/coupons", label: "Coupons", icon: Ticket },
      { href: "/admin/loyalty", label: "Crowd Loyalty", icon: Gem },
      { href: "/admin/referrals", label: "Referrals", icon: UserPlus },
      { href: "/admin/email-templates", label: "Email Templates", icon: Mail },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin/admins", label: "Admin Users", icon: ShieldCheck },
      { href: "/admin/audit-log", label: "Audit Log", icon: Activity },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

/** `find` holds the fields on each tab, so the search box finds a single setting. */
export const SETTINGS_TABS = [
  { key: "store", label: "Store Info", find: "store name currency address logo favicon branding social links facebook instagram tiktok youtube email phone" },
  { key: "contact", label: "Contact Page", find: "contact us heading address phone whatsapp email social opening hours map" },
  { key: "locations", label: "Locations", find: "shops stores pickup branch kandy kottawa matara google business" },
  { key: "shipping", label: "Shipping", find: "delivery types price free shipping threshold bank payment courier express standard" },
  { key: "tax", label: "Tax", find: "vat rate" },
  { key: "policies", label: "Policies", find: "returns refund privacy terms warranty" },
  { key: "notifications", label: "Notifications", find: "alerts email recipients new order low stock refund review" },
  { key: "bank", label: "Bank Deposit", find: "bank transfer account number branch instructions" },
  { key: "payment", label: "Payment", find: "card stripe payhere cash on delivery cod methods" },
];

/** Pages that are not in the menu but can be searched for. */
const MORE_PAGES = [
  { href: "/admin/products/new", label: "Add product", group: "Catalog", find: "new create item" },
  { href: "/admin/categories/new", label: "Add category", group: "Catalog", find: "new create" },
  { href: "/admin/brands/new", label: "Add brand", group: "Catalog", find: "new create logo" },
  { href: "/admin/orders/new", label: "New order", group: "Sales", find: "create manual phone order" },
  { href: "/admin/inventory/count", label: "Store count", group: "Inventory", find: "stock take scan barcode kottawa matara" },
  { href: "/admin/inventory/pos", label: "POS connection", group: "Inventory", find: "sync token till central stock" },
];

/** Other words people may type for a menu page. */
const FIND: Record<string, string> = {
  "/admin": "home overview revenue sales",
  "/admin/analytics": "reports charts revenue export",
  "/admin/inventory": "stock low out of stock",
  "/admin/orders": "invoice export csv refund",
  "/admin/customers": "users accounts",
  "/admin/hero-slides": "slider banner background",
  "/admin/gallery": "photos shop",
  "/admin/offers": "popup promotion sale",
  "/admin/price-pages": "seo price in sri lanka price guides",
  "/admin/coupons": "discount promo code voucher",
  "/admin/loyalty": "points tiers rewards spin win",
  "/admin/referrals": "invite friend points",
  "/admin/email-templates": "order confirmation messages",
  "/admin/admins": "staff operator invite roles permissions",
  "/admin/audit-log": "history activity changes",
};

const SEARCHABLE = [
  ...SECTIONS.flatMap((s) => s.items.map((i) => ({ href: i.href, label: i.label, group: s.title, find: FIND[i.href] ?? "" }))),
  ...MORE_PAGES,
  ...SETTINGS_TABS.map((t) => ({ href: `/admin/settings?tab=${t.key}`, label: t.label, group: "Settings", find: t.find })),
];

export const PAGE_LABELS = new Map([...SECTIONS.flatMap((s) => s.items), ...MORE_PAGES].map((p) => [p.href, p.label]));

/** Pages and settings matching every typed word; matches in the name come first. */
export function searchAdmin(text: string) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const inName = (p: (typeof SEARCHABLE)[number]) => words.every((w) => p.label.toLowerCase().includes(w));
  return SEARCHABLE.filter((p) => {
    const all = `${p.label} ${p.group} ${p.find}`.toLowerCase();
    return words.every((w) => all.includes(w));
  }).sort((a, b) => Number(inName(b)) - Number(inName(a)));
}
