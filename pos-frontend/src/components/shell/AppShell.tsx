import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { Dialog as RxDialog } from "radix-ui";
import { FaBars, FaBolt, FaSearch } from "react-icons/fa";
import type { RootState } from "../../redux/store";
import AccountBar from "./AccountBar";
import CommandPalette from "./CommandPalette";
import Sidebar from "./Sidebar";

const FOLDED_KEY = "pos-menu-folded";
/** Screens that need the width: the menu stays folded there. */
const WIDE_PAGES = ["/quick-order", "/orders/add-past"];

/** Menu on the left, page on the right. On a phone the menu is a drawer behind the top bar's button. */
const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role } = useSelector((state: RootState) => state.user);
  const { pathname } = useLocation();
  const [folded, setFolded] = useState(() => localStorage.getItem(FOLDED_KEY) === "1");
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);

  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [pathname]);

  const wide = WIDE_PAGES.includes(pathname);
  const collapsed = wide || folded;
  const toggle = () => setFolded((was) => { localStorage.setItem(FOLDED_KEY, was ? "0" : "1"); return !was; });
  const openSearch = () => { setDrawer(false); setSearch(true); };

  return (
    <div className="flex min-h-dvh">
      <aside className={`sticky top-0 hidden h-dvh shrink-0 border-r border-dhaba-border/50 bg-dhaba-surface/60 transition-[width] duration-200 md:block ${collapsed ? "w-[68px]" : "w-[216px]"}`}>
        <Sidebar role={role} pathname={pathname} collapsed={collapsed} onToggle={wide ? undefined : toggle} onSearch={openSearch} footer={<AccountBar collapsed={collapsed} />} />
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-dhaba-border/50 bg-dhaba-surface px-3 md:hidden">
          <button type="button" aria-label="Open the menu" onClick={() => setDrawer(true)} className="icon-btn"><FaBars /></button>
          <span className="flex-1 font-display text-base font-extrabold">Dhaba<span className="text-dhaba-accent">POS</span></span>
          <button type="button" aria-label="Search" onClick={openSearch} className="icon-btn"><FaSearch /></button>
          <Link to="/quick-order" className="btn-accent press flex h-10 items-center gap-2 rounded-xl px-3 text-sm"><FaBolt />New</Link>
        </div>
        {children}
      </div>

      <RxDialog.Root open={drawer} onOpenChange={setDrawer}>
        <RxDialog.Portal>
          <RxDialog.Overlay className="overlay-fade fixed inset-0 z-40 bg-black/70" />
          <RxDialog.Content aria-describedby={undefined} className="drawer-slide panel fixed inset-y-0 left-0 z-40 w-[260px] border-r">
            <RxDialog.Title className="sr-only">Menu</RxDialog.Title>
            <Sidebar role={role} pathname={pathname} collapsed={false} onSearch={openSearch} footer={<AccountBar collapsed={false} />} />
          </RxDialog.Content>
        </RxDialog.Portal>
      </RxDialog.Root>

      <CommandPalette open={search} onOpenChange={setSearch} role={role} />
    </div>
  );
};

export default AppShell;
