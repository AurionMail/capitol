"use client";

import Link from "next/link";
import { AurionLogo } from "../Logo";
import { AurionLogoDark } from "../LogoDark";

type DashboardHeaderProps = {
  error: string;
  message: string;
  onClearFeedback: () => void;
};

export function DashboardHeader({ error, message, onClearFeedback }: DashboardHeaderProps) {
  return (
    <>
      <header className="flex h-16 items-center justify-between border-b border-border sm:h-20">
        <Link
          className="flex items-center gap-3 text-sm font-medium tracking-widest text-foreground no-underline"
          href="/"
          aria-label="Aurion Capitol home"
        >
          <span className="grid size-8 place-items-center dark:hidden">
            <AurionLogo className="size-8" />
          </span>
          <span className=" size-8 place-items-center hidden dark:grid">
            <AurionLogoDark className="size-8 " />
          </span>
          <span>
            Aurion <b>Capitol</b>
          </span>
        </Link>
        <div className="flex items-center">
          <form action="/api/auth/logout" method="post">
            <button
              className="cursor-pointer border-0 bg-transparent text-xs text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              type="submit"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      {(error || message) && (
        <div
          className={`relative mt-2 mb-5 rounded-md px-3.5 py-3 pr-10 text-xs ${
            error ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"
          }`}
          role="status"
        >
          {error || message}
          <button
            type="button"
            className="absolute top-1.5 right-3 cursor-pointer border-0 bg-transparent text-xl text-current disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Dismiss message"
            onClick={onClearFeedback}
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}