"use client";

import { StateDot } from "@/app/components/directory/icons";
import { cardClass, cardHeaderClass, tdClass, thClass } from "@/app/components/directory/styles";
import type { ValidationChain } from "@/app/types/directory";

type ValidationChainsCardProps = {
  chains: ValidationChain[];
  loadingChains: boolean;
  busyChainId: string | null;
  onDisable: (chain: ValidationChain) => Promise<void>;
  onEnable: (chain: ValidationChain) => Promise<void>;
  onDelete: (chain: ValidationChain) => Promise<void>;
  onRefresh: () => Promise<void>;
};

function BusyDotsIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
      <path d="M6,14q-0.82,0-1.41-0.59T4,12t0.59-1.41T6,10q0.83,0 1.41,0.59Q8,11.18 8,12T7.41,13.41T6,14Zm6,0q-0.82,0-1.41-0.59T10,12t0.59-1.41T12,10t1.41,0.59Q14,11.18 14,12t-0.59,1.41T12,14Zm6,0q-0.82,0-1.41-0.59T16,12t0.59-1.41T18,10t1.41,0.59Q20,11.18 20,12t-0.59,1.41T18,14Z" />
    </svg>
  );
}

export function ValidationChainsCard({
  chains,
  loadingChains,
  busyChainId,
  onDisable,
  onEnable,
  onDelete,
  onRefresh,
}: ValidationChainsCardProps) {
  return (
    <section className={`${cardClass} overflow-hidden lg:col-span-2`}>
      <div className={cardHeaderClass}>
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-warning/10 text-sm font-bold text-warning">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
            <path d="M7,17q-2.07,0-3.54-1.46T2,12Q2,9.92 3.46,8.46T7,7h3q0.43,0 0.71,0.29T11,8q0,0.42-0.29,0.71T10,9H7Q5.75,9 4.88,9.88T4,12t0.88,2.13T7,15h3q0.43,0 0.71,0.29T11,16t-0.29,0.71T10,17H7Zm2-4q-0.42,0-0.71-0.29Q8,12.43 8,12t0.29-0.71Q8.58,11 9,11h6q0.43,0 0.71,0.29T16,12t-0.29,0.71T15,13H9Zm5,4q-0.42,0-0.71-0.29Q13,16.43 13,16t0.29-0.71T14,15h3q1.25,0 2.13-0.88T20,12T19.13,9.88T17,9H14q-0.42,0-0.71-0.29T13,8q0-0.43 0.29-0.71T14,7h3q2.07,0 3.54,1.46T22,12t-1.46,3.54T17,17H14Z" />
          </svg>
        </div>
        <div className="flex flex-1 items-center justify-between">
          <div>
            <h2 className="m-0 text-base font-bold tracking-tight">Validation chains</h2>
            <p className="mt-1 mb-0 text-xs text-muted-foreground">
              Ordered by creation date descending.
            </p>
          </div>
          {!loadingChains && (
            <span className="grid size-6 min-w-6 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
              {chains.length}
            </span>
          )}
        </div>
      </div>

      {loadingChains ? (
        <div className="px-5 py-9 text-center text-sm text-muted-foreground">
          Loading validation chains…
        </div>
      ) : chains.length === 0 ? (
        <div className="px-5 py-9 text-center text-sm text-muted-foreground">
          No validation chains found.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className={thClass}>CHAIN</th>
                <th className={thClass}>USAGE</th>
                <th className={thClass}>STATUS</th>
                <th className={thClass}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {chains.map((chain) => {
                const isBusy = busyChainId === chain.id;
                const usageDisplay =
                  chain.max_usage !== null && chain.max_usage !== undefined
                    ? `${chain.usage_count} / ${chain.max_usage}`
                    : `${chain.usage_count} / ∞`;

                return (
                  <tr key={chain.id}>
                    <td className={`${tdClass} first:pl-6`}>
                      <div className="grid gap-1">
                        <strong className="font-mono text-xs font-semibold text-foreground">
                          {chain.validation_chain}
                        </strong>
                        <small className="text-xs text-muted-foreground">
                          {chain.comment || "No comment"}
                        </small>
                      </div>
                    </td>
                    <td className={tdClass}>
                      <span className="font-mono text-xs text-foreground">{usageDisplay}</span>
                    </td>
                    <td className={tdClass}>
                      <div className="flex items-center gap-2">
                        <StateDot label="Enabled" present={chain.enabled} hold={false} />
                        <span className="text-xs text-foreground">
                          {chain.enabled ? "Enabled" : "Disabled"}
                        </span>
                      </div>
                    </td>
                    <td className={`${tdClass} pr-5`}>
                      <div className="flex items-center gap-2">
                        {chain.enabled ? (
                          <button
                            type="button"
                            aria-label={`Disable validation chain ${chain.validation_chain}`}
                            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:disabled:bg-transparent hover:disabled:text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                            disabled={!chain.enabled || isBusy}
                            onClick={() => void onDisable(chain)}
                          >
                            {isBusy ? (
                              <BusyDotsIcon />
                            ) : (
                              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
                                <path d="M9,16h6q0.43,0 0.71-0.29T16,15V9q0-0.43-0.29-0.71T15,8H9Q8.58,8 8.29,8.29T8,9v6q0,0.42 0.29,0.71Q8.58,16 9,16Zm3,6q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Z" />
                              </svg>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Enable validation chain ${chain.validation_chain}`}
                            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:disabled:bg-transparent hover:disabled:text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                            disabled={chain.enabled || isBusy}
                            onClick={() => void onEnable(chain)}
                          >
                            {isBusy ? (
                              <BusyDotsIcon />
                            ) : (
                              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
                                <path d="M10.6,13.8L8.45,11.65q-0.28-0.27-0.7-0.27q-0.42,0-0.7,0.27q-0.28,0.28-0.28,0.7q0,0.42 0.28,0.7L9.9,15.9q0.3,0.3 0.7,0.3t0.7-0.3l5.65-5.65q0.28-0.28 0.28-0.7q0-0.42-0.28-0.7q-0.27-0.28-0.7-0.28t-0.7,0.28L10.6,13.8ZM12,22q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Z" />
                              </svg>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete validation chain ${chain.validation_chain}`}
                          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:disabled:bg-transparent hover:disabled:text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={isBusy}
                          onClick={() => void onDelete(chain)}
                        >
                          {isBusy ? (
                            <BusyDotsIcon />
                          ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
                              <path d="M7,21q-0.82,0-1.41-0.59T5,19V6Q4.58,6 4.29,5.71Q4,5.43 4,5T4.29,4.29T5,4H9Q9,3.57 9.29,3.29Q9.58,3 10,3h4q0.43,0 0.71,0.29T15,4h4q0.43,0 0.71,0.29T20,5T19.71,5.71T19,6V19q0,0.82-0.59,1.41T17,21H7Zm5-7.1l1.9,1.9q0.28,0.28 0.7,0.28t0.7-0.28q0.28-0.27 0.28-0.7T15.3,14.4l-1.9-1.9l1.9-1.9q0.28-0.28 0.28-0.7q0-0.42-0.28-0.7T14.6,8.92T13.9,9.2L12,11.1L10.1,9.2Q9.83,8.92 9.4,8.92T8.7,9.2T8.43,9.9q0,0.43 0.28,0.7l1.9,1.9L8.7,14.4q-0.28,0.28-0.28,0.7T8.7,15.8q0.27,0.28 0.7,0.28t0.7-0.28L12,13.9Z" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <button
        type="button"
        className="flex h-10 w-full cursor-pointer items-center gap-2 border-0 border-t border-border bg-card px-5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
        onClick={() => void onRefresh()}
        disabled={loadingChains}
      >
        Refresh chains
      </button>
    </section>
  );
}