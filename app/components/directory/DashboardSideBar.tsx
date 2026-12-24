"use client";

import type { DashboardSection } from "@/app/types/directory";

type DashboardSidebarProps = {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  usersCount: number;
  chainsCount: number;
  loadingUsers: boolean;
  loadingChains: boolean;
  loadingReservedNames: boolean;
  reservedNamesCount: number;
};

const navItemBase =
  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-0 px-3 py-2.5 text-left text-xs font-semibold transition-colors";

export function DashboardSidebar({
  activeSection,
  onSelectSection,
  usersCount,
  chainsCount,
  reservedNamesCount,
  loadingUsers,
  loadingChains,
  loadingReservedNames,
}: DashboardSidebarProps) {
  return (
    <aside
      aria-label="Dashboard sections"
      className="rounded-xl border border-border bg-card p-3 text-card-foreground shadow-md lg:sticky lg:top-6"
    >
      <nav className="flex flex-row gap-1.5 lg:flex-col">
        <button
          type="button"
          aria-current={activeSection === "users" ? "page" : undefined}
          onClick={() => onSelectSection("users")}
          className={`${navItemBase} ${
            activeSection === "users"
              ? "bg-primary text-primary-foreground"
              : "bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor">
              <path d="M5.85,17.1q1.27-0.98 2.85-1.54T12,15t3.3,0.56t2.85,1.54q0.88-1.03 1.36-2.33T20,12q0-3.33-2.34-5.66T12,4Q8.68,4 6.34,6.34T4,12q0,1.47 0.49,2.78q0.49,1.3 1.36,2.33Zm3.66-5.11Q8.5,10.98 8.5,9.5q0-1.48 1.01-2.49T12,6t2.49,1.01T15.5,9.5t-1.01,2.49T12,13q-1.47,0-2.49-1.01ZM12,22q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Z" />
            </svg>
            <span>Users</span>
          </span>
          {!loadingUsers && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                activeSection === "users"
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {usersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          aria-current={activeSection === "validation-chains" ? "page" : undefined}
          onClick={() => {
  console.log("[sidebar] click -> validation-chains");
  onSelectSection("validation-chains");
}}
          className={`${navItemBase} ${
            activeSection === "validation-chains"
              ? "bg-primary text-primary-foreground"
              : "bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor">
              <path d="M7,17q-2.07,0-3.54-1.46T2,12Q2,9.92 3.46,8.46T7,7h3q0.43,0 0.71,0.29T11,8q0,0.42-0.29,0.71T10,9H7Q5.75,9 4.88,9.88T4,12t0.88,2.13T7,15h3q0.43,0 0.71,0.29T11,16t-0.29,0.71T10,17H7Zm2-4q-0.42,0-0.71-0.29Q8,12.43 8,12t0.29-0.71Q8.58,11 9,11h6q0.43,0 0.71,0.29T16,12t-0.29,0.71T15,13H9Zm5,4q-0.42,0-0.71-0.29Q13,16.43 13,16t0.29-0.71T14,15h3q1.25,0 2.13-0.88T20,12T19.13,9.88T17,9H14q-0.42,0-0.71-0.29T13,8q0-0.43 0.29-0.71T14,7h3q2.07,0 3.54,1.46T22,12t-1.46,3.54T17,17H14Z" />
            </svg>
            <span>Validation chains</span>
          </span>
          {!loadingChains && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                activeSection === "validation-chains"
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {chainsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          aria-current={activeSection === "reserved-names" ? "page" : undefined}
          onClick={() => {
  console.log("[sidebar] click -> reserved-names");
  onSelectSection("reserved-names");
}}
          className={`${navItemBase} ${
            activeSection === "reserved-names"
              ? "bg-primary text-primary-foreground"
              : "bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor">
              <path d="M7,17q-2.07,0-3.54-1.46T2,12Q2,9.92 3.46,8.46T7,7h3q0.43,0 0.71,0.29T11,8q0,0.42-0.29,0.71T10,9H7Q5.75,9 4.88,9.88T4,12t0.88,2.13T7,15h3q0.43,0 0.71,0.29T11,16t-0.29,0.71T10,17H7Zm2-4q-0.42,0-0.71-0.29Q8,12.43 8,12t0.29-0.71Q8.58,11 9,11h6q0.43,0 0.71,0.29T16,12t-0.29,0.71T15,13H9Zm5,4q-0.42,0-0.71-0.29Q13,16.43 13,16t0.29-0.71T14,15h3q1.25,0 2.13-0.88T20,12T19.13,9.88T17,9H14q-0.42,0-0.71-0.29T13,8q0-0.43 0.29-0.71T14,7h3q2.07,0 3.54,1.46T22,12t-1.46,3.54T17,17H14Z" />
            </svg>
            <span>Reserved names</span>
          </span>
          {!loadingReservedNames && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                activeSection === "reserved-names"
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {reservedNamesCount}
            </span>
          )}
        </button>
      </nav>
    </aside>
  );
}