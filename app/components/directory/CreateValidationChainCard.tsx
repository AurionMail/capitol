"use client";

import type { FormEvent } from "react";
import { cardClass, cardHeaderClass, inputClass, labelClass } from "@/app/components/directory/styles";

type CreateValidationChainCardProps = {
  enabledInitial: boolean;
  setEnabledInitial: (value: boolean) => void;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
};

export function CreateValidationChainCard({
  enabledInitial,
  setEnabledInitial,
  busy,
  onSubmit,
}: CreateValidationChainCardProps) {
  return (
    <section className={cardClass}>
      <div className={cardHeaderClass}>
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-info/10 text-sm font-bold text-info">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
            <path d="M11,13v3q0,0.43 0.29,0.71T12,17t0.71-0.29Q13,16.43 13,16V13h3q0.43,0 0.71-0.29Q17,12.43 17,12t-0.29-0.71T16,11H13V8q0-0.43-0.29-0.71T12,7T11.29,7.29T11,8v3H8q-0.42,0-0.71,0.29T7,12t0.29,0.71T8,13h3ZM5,21q-0.83,0-1.41-0.59T3,19V5Q3,4.17 3.59,3.59T5,3H19q0.83,0 1.41,0.59T21,5V19q0,0.82-0.59,1.41T19,21H5Z" />
          </svg>
        </div>
        <div>
          <h2 className="m-0 text-base font-bold tracking-tight">Create validation chain</h2>
          <p className="mt-1 mb-0 text-xs text-muted-foreground">
            Create a unique validation or referral chain code.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="grid gap-4 p-4 sm:p-6">
        <label className={labelClass}>
          Validation chain
          <input
            className={inputClass}
            name="validation_chain"
            required
            placeholder="Your awesome code"
          />
        </label>

        <label className={labelClass}>
          Comment
          <span className="text-xs font-normal tracking-wider text-muted-foreground">OPTIONAL</span>
          <input
            className={inputClass}
            name="comment"
            placeholder="Referral or campaign note"
          />
        </label>

        <label className={labelClass}>
          Max usage
          <span className="text-xs font-normal tracking-wider text-muted-foreground">OPTIONAL</span>
          <input
            className={inputClass}
            name="max_usage"
            type="number"
            min={1}
            step={1}
            placeholder="Unlimited"
          />
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
          <input
            type="checkbox"
            checked={enabledInitial}
            onChange={(e) => setEnabledInitial(e.target.checked)}
            className="size-4 rounded border-input"
          />
          Enabled immediately
        </label>

        <button
          className="mt-1 flex h-10 cursor-pointer items-center justify-center gap-3 rounded-md border-0 bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          type="submit"
          disabled={busy}
        >
          {busy ? "Creating…" : "Create chain"}
        </button>
      </form>
    </section>
  );
}