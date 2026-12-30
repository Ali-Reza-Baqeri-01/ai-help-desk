import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-full border px-4.5 text-[15px] font-semibold whitespace-nowrap disabled:opacity-60";

const LOOKS = {
  dark: `${BUTTON} border-ink bg-ink text-white hover:bg-black`,
  light: `${BUTTON} border-edge bg-white hover:bg-side`,
  plain: `${BUTTON} border-transparent hover:underline`,
};
export type Look = keyof typeof LOOKS;
export const buttonLook = (look: Look) => LOOKS[look];

export const textLink = "font-semibold text-brand hover:underline";

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-problem px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap text-problem-ink">
      {children}
    </span>
  );
}

/** The bar at the top of each page. On a phone it has an arrow back to the menu. */
export function PageHeader({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <header className="flex min-h-18 items-center gap-2 border-b border-line px-5 py-3">
      <Link href="/" aria-label="Back to the menu" className="-ml-3 grid size-11 place-items-center rounded-full hover:bg-side tablet:hidden">
        <Icon name="back" />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px] leading-6 font-semibold">{title}</h1>
        <p className="truncate text-sm text-soft">{subtitle}</p>
      </div>
      {children}
    </header>
  );
}

/** A list to choose from. It draws its own arrow, because the browser puts it too close to the edge. */
export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return (
    <span className={`relative inline-block ${className}`}>
      <select {...props} className="min-h-11 w-full appearance-none rounded-full border border-edge bg-white pr-11 pl-4.5 text-[15px]" />
      <span className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center"><Icon name="down" /></span>
    </span>
  );
}

const ICONS = {
  down: "M6 9l6 6 6-6",
  back: "M15 5l-7 7 7 7",
  send: "M12 19V5M6 11l6-6 6 6",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  list: "M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M12 6h8M12 12h8M12 18h8",
  server: "M5 4h14a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM5 13h14a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1v-5a1 1 0 011-1zM7.5 7.5h.01M7.5 16.5h.01",
};

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}
