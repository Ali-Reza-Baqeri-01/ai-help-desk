"use client";

import { buttonLook } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="m-auto max-w-sm p-6 text-center">
      <h1 className="text-xl font-bold">This page could not be loaded</h1>
      <p className="mt-2 mb-5 text-soft">Please try again in a moment.</p>
      <button type="button" className={buttonLook("dark")} onClick={reset}>Try again</button>
    </div>
  );
}
