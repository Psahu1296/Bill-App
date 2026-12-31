import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Tooltip } from "radix-ui";
import { FaAngleDoubleLeft, FaAngleDoubleRight, FaBolt, FaSearch } from "react-icons/fa";
import logo from "../../assets/images/logo.png";
import { activePath, navFor } from "./nav";

interface SidebarProps {
  role: string;
  pathname: string;
  collapsed: boolean;
  /** Left out where the width is fixed: Quick Order, and the phone drawer. */
  onToggle?: () => void;
  onSearch: () => void;
  /** Account, reminders and online switch. */
  footer: React.ReactNode;
}

/** Names an icon when the menu is folded. */
function Hint({ label, show, children }: { label: string; show: boolean; children: React.ReactElement }) {
  if (!show) return children;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={10} className="menu-pop panel z-[60] rounded-lg px-3 py-1.5 text-sm font-semibold text-dhaba-text">{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

const Sidebar: React.FC<SidebarProps> = ({ role, pathname, collapsed, onToggle, onSearch, footer }) => {
  const active = activePath(pathname);
  const row = `relative flex h-9 w-full items-center gap-3 rounded-xl text-sm font-semibold transition-colors ${collapsed ? "justify-center" : "px-3"}`;

  return (
    <Tooltip.Provider delayDuration={150}>
      <div className="flex h-full flex-col gap-2 p-3">
        <div className={`flex items-center ${collapsed ? "justify-center" : "gap-2.5 px-1"} pb-1`}>
          <img src={logo} alt="" className="h-9 w-9 rounded-xl" />
          {!collapsed && <span className="flex-1 font-display text-lg font-extrabold text-dhaba-text">Dhaba<span className="text-dhaba-accent">POS</span></span>}
          {!collapsed && onToggle && <button type="button" onClick={onToggle} aria-label="Fold the menu" className="icon-btn"><FaAngleDoubleLeft /></button>}
        </div>

        <Hint label="New order" show={collapsed}>
          <Link to="/quick-order" aria-label="New order" className={`btn-accent press flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl text-sm ${pathname === "/quick-order" ? "ring-2 ring-dhaba-accent/40 ring-offset-2 ring-offset-dhaba-bg" : ""}`}>
            <FaBolt />{!collapsed && "New order"}
          </Link>
        </Hint>
        <Hint label="Search (Ctrl K)" show={collapsed}>
          <button type="button" onClick={onSearch} aria-label="Search" className={`${row} shrink-0 border border-dhaba-border/60 bg-dhaba-surface text-dhaba-muted hover:border-dhaba-accent/40 hover:text-dhaba-text`}>
            <FaSearch />{!collapsed && <><span>Search</span><kbd className="ml-auto rounded-md border border-dhaba-border px-1.5 font-body text-xs">Ctrl K</kbd></>}
          </button>
        </Hint>

        <nav aria-label="Main" className="scrollbar-none -mx-1 min-h-0 flex-1 space-y-1 divide-y divide-dhaba-border/40 overflow-y-auto px-1">
          {navFor(role).map((group) => (
            <div key={group[0].path} className="pt-1">
              {group.map(({ path, label, icon: Icon }) => {
                const isActive = path === active;
                return (
                  <Hint key={path} label={label} show={collapsed}>
                    <Link to={path} aria-label={label} aria-current={isActive ? "page" : undefined} className={`${row} ${isActive ? "text-dhaba-accent" : "text-dhaba-muted hover:bg-dhaba-surface-hover hover:text-dhaba-text"}`}>
                      {isActive && <motion.span layoutId="nav-active" transition={{ type: "spring", duration: 0.4, bounce: 0.18 }} className="nav-active absolute inset-0 rounded-xl" />}
                      <Icon className="relative shrink-0 text-base" />{!collapsed && <span className="relative truncate">{label}</span>}
                    </Link>
                  </Hint>
                );
              })}
            </div>
          ))}
        </nav>

        {collapsed && onToggle && <button type="button" onClick={onToggle} aria-label="Open the menu" className="icon-btn mx-auto"><FaAngleDoubleRight /></button>}
        {footer}
      </div>
    </Tooltip.Provider>
  );
};

export default Sidebar;
