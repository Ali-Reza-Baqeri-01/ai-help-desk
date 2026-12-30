"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A frame that scrolls into view and turns blue when somebody follows a link to it. */
export function SystemFrame({ isShown, className, children }: { isShown: boolean; className: string; children: ReactNode }) {
  const frame = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (isShown) frame.current?.scrollIntoView({ block: "center" });
  }, [isShown]);
  return (
    <li ref={frame} className={`${className} ${isShown ? "border-brand bg-[#f5f7ff]" : ""}`}>
      {children}
    </li>
  );
}
