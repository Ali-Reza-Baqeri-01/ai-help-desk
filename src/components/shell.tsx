"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The menu and the page side by side. On a phone, "/" shows the menu and every other address shows the page. */
export function Shell({ menu, children }: { menu: ReactNode; children: ReactNode }) {
  const onMenu = usePathname() === "/";
  return (
    <div className="flex h-dvh overflow-hidden">
      <aside
        aria-label="Menu"
        className={`${onMenu ? "flex" : "hidden"} w-full flex-col border-r border-line bg-side tablet:flex tablet:w-77 tablet:flex-none`}
      >
        {menu}
      </aside>
      <main className={`${onMenu ? "hidden" : "flex"} min-w-0 flex-1 flex-col tablet:flex`}>{children}</main>
    </div>
  );
}

/** A link in the menu that shows which page is open. */
export function MenuLink({ href, also, children }: { href: string; also?: string; children: ReactNode }) {
  const path = usePathname();
  const isOpen = path === href || path === also;
  return (
    <Link
      href={href}
      aria-current={isOpen ? "page" : undefined}
      className="flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-line aria-[current=page]:bg-chosen"
    >
      {children}
    </Link>
  );
}
