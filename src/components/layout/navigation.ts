import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Boxes,
  CalendarClock,
  FolderTree,
  Gem,
  Headphones,
  LayoutDashboard,
  LayoutTemplate,
  MailQuestion,
  MessageSquareQuote,
  ShoppingBag,
  TicketPercent,
  TrendingUp,
  Users,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  keywords: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard, keywords: "home kpi overview stats" },
      { href: "/reports", label: "Sales Reports", icon: BarChart3, keywords: "revenue analytics csv daily" },
    ],
  },
  {
    label: "Catalog & Vault",
    items: [
      { href: "/products", label: "Products", icon: Gem, keywords: "sku jewellery rings necklaces gold" },
      { href: "/categories", label: "Categories", icon: FolderTree, keywords: "collections parent order" },
      { href: "/rates", label: "Metal Rates", icon: TrendingUp, keywords: "gold silver platinum purity live" },
      { href: "/inventory", label: "Inventory", icon: Boxes, keywords: "stock low audit adjust" },
    ],
  },
  {
    label: "Commerce",
    items: [
      { href: "/orders", label: "Orders", icon: ShoppingBag, keywords: "tracking returns exchanges shipping" },
      { href: "/coupons", label: "Coupons", icon: TicketPercent, keywords: "promo discount code" },
      { href: "/customers", label: "Customers", icon: Users, keywords: "users accounts status" },
    ],
  },
  {
    label: "Client Care",
    items: [
      { href: "/appointments", label: "Appointments", icon: CalendarClock, keywords: "virtual boutique visit" },
      { href: "/enquiries", label: "Enquiries", icon: MailQuestion, keywords: "contact leads questions" },
      { href: "/support", label: "Support", icon: Headphones, keywords: "tickets priority help" },
      { href: "/reviews", label: "Reviews", icon: MessageSquareQuote, keywords: "ratings feedback moderation" },
    ],
  },
  {
    label: "Experience",
    items: [
      { href: "/storefront", label: "Storefront CMS", icon: LayoutTemplate, keywords: "banners hero occasion reels trust bar" },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);
