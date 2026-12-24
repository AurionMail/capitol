"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  cardClass,
  cardHeaderClass,
  inputClass,
  labelClass,
  linkButtonClass,
  selectClass,
  tdClass,
  thClass,
} from "@/app/components/directory/styles";

type ReservedNamesSectionProps = {
  reservedNames: string[];
  loading: boolean;
  formBusy: boolean;
  busyUsername: string | null;
  onAdd: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onDelete: (username: string) => Promise<void>;
  onRefresh: () => Promise<void>;
};

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50, 100] as const;

export function ReservedNamesSection({
  reservedNames,
  loading,
  formBusy,
  busyUsername,
  onAdd,
  onDelete,
  onRefresh,
}: ReservedNamesSectionProps) {
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState(1);

  const normalizedSearch = search.trim().toLowerCase();
  const isFiltered = normalizedSearch !== "";

  const filteredNames = useMemo(() => {
    if (!isFiltered) return reservedNames;
    return reservedNames.filter((username) =>
      username.toLowerCase().includes(normalizedSearch),
    );
  }, [reservedNames, isFiltered, normalizedSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredNames.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [normalizedSearch, pageSize]);

  const paginatedNames = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredNames.slice(start, start + pageSize);
  }, [filteredNames, currentPage, pageSize]);

  const rangeStart = filteredNames.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, filteredNames.length);

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
      <section className={cardClass}>
        <div className={cardHeaderClass}>
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-destructive/10 text-sm font-bold text-destructive">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
              <path d="M12,2L4,5v6.09c0,5.05 3.41,9.76 8,10.91c4.59-1.15 8-5.86 8-10.91V5L12,2z M15.5,14.09L14.09,15.5L12,13.41L9.91,15.5L8.5,14.09L10.59,12L8.5,9.91L9.91,8.5L12,10.59L14.09,8.5L15.5,9.91L13.41,12L15.5,14.09z" />
            </svg>
          </div>
          <div>
            <h2 className="m-0 text-base font-bold tracking-tight">Reserve username</h2>
            <p className="mt-1 mb-0 text-xs text-muted-foreground">
              Block addresses like admin@ or support@.
            </p>
          </div>
        </div>

        <form onSubmit={onAdd} className="grid gap-4 p-4 sm:p-6">
          <label className={labelClass}>
            Username
            <input
              className={inputClass}
              name="username"
              required
              placeholder="admin, support, postmaster…"
            />
          </label>

          <button
            className="mt-1 flex h-10 cursor-pointer items-center justify-center gap-3 rounded-md border-0 bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            type="submit"
            disabled={formBusy}
          >
            {formBusy ? "Saving…" : "Add reserved name"}
          </button>
        </form>
      </section>

      <section className={`${cardClass} overflow-hidden xl:col-span-2`}>
        <div className={cardHeaderClass}>
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-warning/10 text-sm font-bold text-warning">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
              <path d="M3,6h18v2H3V6m0,5h18v2H3v-2m0,5h18v2H3v-2Z" />
            </svg>
          </div>
          <div className="flex flex-1 items-center justify-between">
            <div>
              <h2 className="m-0 text-base font-bold tracking-tight">Reserved names</h2>
              <p className="mt-1 mb-0 text-xs text-muted-foreground">
                Loaded from RESERVED_NAMES_LIST_FILE_PATH (ignores empty lines and # comments).
              </p>
            </div>
            {!loading && (
              <span className="grid h-6 min-w-6 place-items-center rounded-full bg-muted px-2 text-xs font-semibold text-muted-foreground">
                {isFiltered ? `${filteredNames.length}/${reservedNames.length}` : reservedNames.length}
              </span>
            )}
          </div>
        </div>

        {!loading && reservedNames.length > 0 && (
          <div className="flex flex-wrap items-end gap-3 border-b border-border px-4 py-3 sm:px-6">
            <label className="grid min-w-48 flex-1 gap-1 text-xs font-semibold text-foreground">
              Search
              <input
                type="search"
                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/20"
                placeholder="Filter by username…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>

            <label className="grid gap-1 text-xs font-semibold text-foreground">
              Per page
              <select
                className={selectClass}
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>

            {isFiltered && (
              <button
                type="button"
                className={linkButtonClass}
                onClick={() => setSearch("")}
              >
                Reset search
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="px-5 py-9 text-center text-sm text-muted-foreground">
            Loading reserved names…
          </div>
        ) : reservedNames.length === 0 ? (
          <div className="px-5 py-9 text-center text-sm text-muted-foreground">
            No reserved usernames found.
          </div>
        ) : filteredNames.length === 0 ? (
          <div className="px-5 py-9 text-center text-sm text-muted-foreground">
            No reserved usernames match &ldquo;{search.trim()}&rdquo;.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr>
                    <th className={thClass}>USERNAME</th>
                    <th className={thClass}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedNames.map((username) => {
                    const isBusy = busyUsername === username;
                    return (
                      <tr key={username}>
                        <td className={`${tdClass} first:pl-6`}>
                          <strong className="font-mono text-xs font-semibold text-foreground">
                            {username}
                          </strong>
                        </td>
                        <td className={`${tdClass} pr-5`}>
                          <button
                            type="button"
                            aria-label={`Remove reserved username ${username}`}
                            disabled={isBusy}
                            onClick={() => void onDelete(username)}
                            className="grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:bg-secondary hover:text-destructive disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isBusy ? "…" : (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
                              <path d="M7,21q-0.82,0-1.41-0.59T5,19V6Q4.58,6 4.29,5.71Q4,5.43 4,5T4.29,4.29T5,4H9Q9,3.57 9.29,3.29Q9.58,3 10,3h4q0.43,0 0.71,0.29T15,4h4q0.43,0 0.71,0.29T20,5T19.71,5.71T19,6V19q0,0.82-0.59,1.41T17,21H7Zm5-7.1l1.9,1.9q0.28,0.28 0.7,0.28t0.7-0.28q0.28-0.27 0.28-0.7T15.3,14.4l-1.9-1.9l1.9-1.9q0.28-0.28 0.28-0.7q0-0.42-0.28-0.7T14.6,8.92T13.9,9.2L12,11.1L10.1,9.2Q9.83,8.92 9.4,8.92T8.7,9.2T8.43,9.9q0,0.43 0.28,0.7l1.9,1.9L8.7,14.4q-0.28,0.28-0.28,0.7T8.7,15.8q0.27,0.28 0.7,0.28t0.7-0.28L12,13.9Z" />
                            </svg>)}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-xs text-muted-foreground sm:px-6">
              <span>
                Showing {rangeStart}–{rangeEnd} of {filteredNames.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="h-7 cursor-pointer rounded-md border border-input bg-background px-2.5 font-semibold text-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span className="font-mono">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  className="h-7 cursor-pointer rounded-md border border-input bg-background px-2.5 font-semibold text-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}

        <button
          type="button"
          className="flex h-10 w-full cursor-pointer items-center gap-2 border-0 border-t border-border bg-card px-5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => void onRefresh()}
          disabled={loading}
        >
          Refresh list
        </button>
      </section>
    </div>
  );
}