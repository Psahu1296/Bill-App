import type { IconType } from "react-icons";
import { FaBoxOpen, FaCashRegister, FaChartLine, FaClipboardList, FaCog, FaCoffee, FaHome, FaListUl, FaReceipt, FaTicketAlt, FaUserFriends, FaUsers, FaUtensils } from "react-icons/fa";
import { MdTableBar } from "react-icons/md";

export interface NavItem {
  path: string;
  label: string;
  icon: IconType;
  adminOnly?: boolean;
  /** Other addresses that belong to this item. */
  also?: string[];
  /** Extra words the Ctrl+K search finds it by. */
  keywords?: string;
}

/** Every screen in the menu. The sidebar and the Ctrl+K search both read this list. */
export const NAV_GROUPS: NavItem[][] = [
  [
    { path: "/", label: "Home", icon: FaHome },
    { path: "/tables", label: "Tables", icon: MdTableBar },
    { path: "/orders", label: "Orders", icon: FaListUl, also: ["/orders/add-past"], keywords: "bills" },
    { path: "/tokens", label: "Tokens", icon: FaTicketAlt, keywords: "kitchen cook" },
    { path: "/consumables", label: "Tea & Gutka", icon: FaCoffee, keywords: "cigarette chai consumables" },
  ],
  [
    { path: "/customers", label: "Customers", icon: FaUserFriends, keywords: "dues ledger khata" },
    { path: "/requests", label: "Requests", icon: FaClipboardList, keywords: "pre-order dish" },
  ],
  [
    { path: "/dashboard", label: "Dashboard", icon: FaChartLine, adminOnly: true, keywords: "sales earnings report" },
    { path: "/dashboard/dishes", label: "Dishes", icon: FaUtensils, adminOnly: true, keywords: "menu price" },
    { path: "/cash-count", label: "Cash count", icon: FaCashRegister, keywords: "drawer galla closing hisab" },
    { path: "/expenses", label: "Expenses", icon: FaReceipt },
    { path: "/inventory", label: "Inventory", icon: FaBoxOpen, keywords: "stock" },
    { path: "/staff", label: "Staff", icon: FaUsers, keywords: "salary accounts" },
  ],
];

/** Sits at the foot of the menu, away from the daily screens. */
export const SETTINGS: NavItem = { path: "/settings", label: "Settings", icon: FaCog, keywords: "update backup server online" };

export const navFor = (role: string) =>
  NAV_GROUPS
    .map((group) => group.filter((item) => !item.adminOnly || role === "Admin"))
    .filter((group) => group.length > 0);

/** The menu item a page belongs to: its own path, one listed in `also`, or the longest parent path. */
export function activePath(pathname: string): string | null {
  const all = NAV_GROUPS.flat();
  const listed = all.find((item) => item.path === pathname || item.also?.includes(pathname));
  if (listed) return listed.path;
  const parents = all.filter((item) => item.path !== "/" && pathname.startsWith(`${item.path}/`));
  return parents.sort((a, b) => b.path.length - a.path.length)[0]?.path ?? null;
}
