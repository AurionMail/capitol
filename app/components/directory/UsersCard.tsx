"use client";

import type { Dispatch, SetStateAction } from "react";
import { KeyIcon, StateDot } from "@/app/components/directory/icons";
import {
  cardClass,
  cardHeaderClass,
  linkButtonClass,
  selectClass,
  tdClass,
  thClass,
} from "@/app/components/directory/styles";
import { formatBytes, selectionKey } from "@/lib/client/directory/helpers";
import type {
  DirectoryUser,
  PresenceFilter,
  SortKey,
  StalwartRole,
  StalwartUserData,
} from "@/lib/server/directory/types";

const BYTES_PER_GB = 1024 ** 3;

function bytesToGbInput(bytes: number | null): string {
  if (bytes == null || !Number.isFinite(bytes)) return "";
  const gb = bytes / BYTES_PER_GB;
  return Number(gb.toFixed(2)).toString();
}

function gbToBytes(gb: number): number {
  return Math.round(gb * BYTES_PER_GB);
}

type UsersCardProps = {
  users: DirectoryUser[];
  displayedUsers: DirectoryUser[];
  visibleUsersCount: number;
  hiddenCount: number;
  collapsedCount: number;
  roles: StalwartRole[];
  drafts: Record<string, string>;
  setDrafts: Dispatch<SetStateAction<Record<string, string>>>;
  quotaDrafts: Record<string, string>;
  setQuotaDrafts: Dispatch<SetStateAction<Record<string, string>>>;
  selectedAccountIds: string[];
  onToggleSelectAccount: (accountId: string) => void;
  onToggleSelectAllVisible: () => void;
  onClearSelectedAccounts: () => void;
  bulkQuotaGb: string;
  setBulkQuotaGb: (value: string) => void;
  bulkQuotaBusy: boolean;
  busyQuotaUser: string | null;
  onSaveDiskQuota: (user: StalwartUserData, rawGb?: string) => Promise<void>;
  onSaveBulkDiskQuota: (overrideBytes?: number | null) => Promise<void>;
  loadingUsers: boolean;
  busyUser: string | null;
  copyingUser: string | null;
  filtersActive: boolean;
  search: string;
  setSearch: (value: string) => void;
  sortKey: SortKey;
  setSortKey: (value: SortKey) => void;
  ldapFilter: PresenceFilter;
  setLdapFilter: (value: PresenceFilter) => void;
  stalwartFilter: PresenceFilter;
  setStalwartFilter: (value: PresenceFilter) => void;
  cryptpadFilter: PresenceFilter;
  setCryptpadFilter: (value: PresenceFilter) => void;
  roleFilter: string;
  setRoleFilter: (value: string) => void;
  expanded: boolean;
  setExpanded: Dispatch<SetStateAction<boolean>>;
  onSaveRole: (user: StalwartUserData) => Promise<void>;
  onCopyCryptPadKey: (user: DirectoryUser) => Promise<void>;
  onRefresh: () => Promise<void>;
};

export function UsersCard({
  users,
  displayedUsers,
  visibleUsersCount,
  hiddenCount,
  collapsedCount,
  roles,
  drafts,
  setDrafts,
  quotaDrafts,
  setQuotaDrafts,
  selectedAccountIds,
  onToggleSelectAccount,
  onToggleSelectAllVisible,
  onClearSelectedAccounts,
  bulkQuotaGb,
  setBulkQuotaGb,
  bulkQuotaBusy,
  busyQuotaUser,
  onSaveDiskQuota,
  onSaveBulkDiskQuota,
  loadingUsers,
  busyUser,
  copyingUser,
  filtersActive,
  search,
  setSearch,
  sortKey,
  setSortKey,
  ldapFilter,
  setLdapFilter,
  stalwartFilter,
  setStalwartFilter,
  cryptpadFilter,
  setCryptpadFilter,
  roleFilter,
  setRoleFilter,
  expanded,
  setExpanded,
  onSaveRole,
  onCopyCryptPadKey,
  onRefresh,
}: UsersCardProps) {
  const visibleAccountIds = displayedUsers
    .map((u) => u.sources.stalwart?.id)
    .filter((id): id is string => Boolean(id));
  const allVisibleSelected =
    visibleAccountIds.length > 0 &&
    visibleAccountIds.every((id) => selectedAccountIds.includes(id));

  return (
    <div className="grid grid-cols-1 items-start gap-5">
      <section className={`${cardClass} overflow-hidden`}>
        <div className={cardHeaderClass}>
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-destructive/10 text-xl text-destructive">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
              <path d="M5.85,17.1q1.27-0.98 2.85-1.54T12,15t3.3,0.56t2.85,1.54q0.88-1.03 1.36-2.33T20,12q0-3.33-2.34-5.66T12,4Q8.68,4 6.34,6.34T4,12q0,1.47 0.49,2.78q0.49,1.3 1.36,2.33Zm3.66-5.11Q8.5,10.98 8.5,9.5q0-1.48 1.01-2.49T12,6t2.49,1.01T15.5,9.5t-1.01,2.49T12,13q-1.47,0-2.49-1.01ZM12,22q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Z" />
            </svg>
          </div>
          <div className="flex flex-1 items-center justify-between">
            <div>
              <h2 className="m-0 text-base font-bold tracking-tight">Aurion users</h2>
              <p className="mt-1 mb-0 text-xs text-muted-foreground">
                Accounts are matched by username, email address, or name.
              </p>
            </div>
            {!loadingUsers && (
              <span className="grid size-6 min-w-6 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                {filtersActive ? `${visibleUsersCount}/${users.length}` : users.length}
              </span>
            )}
          </div>
        </div>

        {!loadingUsers && users.length > 0 && (
          <div className="flex flex-wrap items-end gap-3 border-b border-border px-4 py-3 sm:px-6">
            <label className="grid min-w-48 flex-1 gap-1 text-xs font-semibold text-foreground">
              Search
              <input
                type="search"
                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/20"
                placeholder="Name, username or email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-foreground">
              Sort by
              <select
                className={selectClass}
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
              >
                <option value="name-asc">Name (A → Z)</option>
                <option value="name-desc">Name (Z → A)</option>
                <option value="created-desc">Newest LDAP account first</option>
                <option value="created-asc">Oldest LDAP account first</option>
              </select>
            </label>

            {(
              [
                ["LDAP", ldapFilter, setLdapFilter],
                ["Stalwart", stalwartFilter, setStalwartFilter],
                ["CryptPad", cryptpadFilter, setCryptpadFilter],
              ] as const
            ).map(([label, value, setValue]) => (
              <label key={label} className="grid gap-1 text-xs font-semibold text-foreground">
                {label}
                <select
                  className={selectClass}
                  value={value}
                  onChange={(e) => setValue(e.target.value as PresenceFilter)}
                >
                  <option value="all">All</option>
                  <option value="present">Present</option>
                  <option value="missing">Missing</option>
                </select>
              </label>
            ))}

            <label className="grid gap-1 text-xs font-semibold text-foreground">
              Role
              <select
                className={selectClass}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="all">All roles</option>
                <option value="User">User · default role</option>
                <option value="Admin">Admin · default role</option>
                {roles.map((role) => (
                  <option key={role.id} value={`role:${role.id}`}>
                    {role.name}
                  </option>
                ))}
                <option value="none">No Stalwart account</option>
              </select>
            </label>

            {filtersActive && (
              <button
                type="button"
                className={linkButtonClass}
                onClick={() => {
                  setLdapFilter("all");
                  setSearch("");
                  setStalwartFilter("all");
                  setCryptpadFilter("all");
                  setRoleFilter("all");
                }}
              >
                Reset filters
              </button>
            )}
          </div>
        )}

        {selectedAccountIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-2.5 sm:px-6">
            <span className="text-xs font-semibold text-foreground">
              {selectedAccountIds.length} Stalwart account(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <span>maxDiskQuota (GB):</span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="Unlimited"
                  className="h-8 w-28 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/20"
                  value={bulkQuotaGb}
                  onChange={(e) => setBulkQuotaGb(e.target.value)}
                  disabled={bulkQuotaBusy}
                />
              </label>
              <button
                type="button"
                className="h-8 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => void onSaveBulkDiskQuota()}
                disabled={bulkQuotaBusy}
              >
                {bulkQuotaBusy ? "Applying…" : "Apply quota"}
              </button>
              <button
                type="button"
                className="h-8 rounded-md border border-input bg-background px-3 text-xs font-semibold text-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => void onSaveBulkDiskQuota(null)}
                disabled={bulkQuotaBusy}
              >
                Clear quota (unlimited)
              </button>
              <button
                type="button"
                className={linkButtonClass}
                onClick={onClearSelectedAccounts}
                disabled={bulkQuotaBusy}
              >
                Clear selection
              </button>
            </div>
          </div>
        )}

        {loadingUsers ? (
          <div className="px-5 py-9 text-center text-sm text-muted-foreground">Loading users…</div>
        ) : users.length === 0 ? (
          <div className="px-5 py-9 text-center text-sm text-muted-foreground">
            No Stalwart users found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr>
                  <th className={`${thClass} w-10 pl-6`}>
                    <input
                      type="checkbox"
                      aria-label="Select all visible Stalwart accounts"
                      checked={allVisibleSelected}
                      disabled={visibleAccountIds.length === 0}
                      onChange={onToggleSelectAllVisible}
                    />
                  </th>
                  <th className={thClass}>USER</th>
                  <th className={thClass}>STATE</th>
                  <th className={thClass}>DISK USAGE / QUOTA</th>
                  <th className={thClass}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {displayedUsers.map((user) => {
                  const account = user.sources.stalwart;
                  const cryptpad = user.sources.cryptpad;
                  const selected = account
                    ? drafts[account.id] ?? selectionKey(account.assignment)
                    : "";
                  const hasCurrentOption =
                    account?.assignment["@type"] === "Custom" &&
                    Object.keys(account.assignment.roleIds ?? {}).length > 1;

                  const roleDirty =
                    account != null &&
                    Boolean(drafts[account.id]) &&
                    drafts[account.id] !== selectionKey(account.assignment);

                  const currentQuotaGb = account ? bytesToGbInput(account.maxDiskQuota) : "";
                  const draftQuotaGb = account
                    ? (quotaDrafts[account.id] ?? currentQuotaGb)
                    : "";
                  const parsedDraftQuota = draftQuotaGb.trim().replace(",", ".");
                  const parsedDraftBytes =
                    parsedDraftQuota === ""
                      ? null
                      : Number.isFinite(Number(parsedDraftQuota)) && Number(parsedDraftQuota) >= 0
                        ? gbToBytes(Number(parsedDraftQuota))
                        : NaN;
                  const quotaDirty =
                    account != null &&
                    !Number.isNaN(parsedDraftBytes) &&
                    parsedDraftBytes !== account.maxDiskQuota;

                  const isSavingRow =
                    account != null &&
                    (busyUser === account.id || busyQuotaUser === account.id);

                  async function handleSaveRowChanges() {
                    if (!account) return;
                    if (roleDirty) {
                      await onSaveRole(account);
                    }
                    if (quotaDirty) {
                      await onSaveDiskQuota(account, draftQuotaGb);
                    }
                  }

                  return (
                    <tr key={user.key}>
                      <td
                        className={`${tdClass} pl-6`}
                        onClick={() => account && onToggleSelectAccount(account.id)}
                      >
                        {account ? (
                          <input
                            type="checkbox"
                            aria-label={`Select ${user.displayName}`}
                            checked={selectedAccountIds.includes(account.id)}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => onToggleSelectAccount(account.id)}
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className={tdClass}>
                        <div className="flex min-w-36 items-center gap-2.5">
                          <span className={`grid size-8 shrink-0 place-items-center rounded-full  font-sans text-xs font-bold 
                            ${user.state !== "active" ? "bg-destructive/10 text-destructive" : 
                            (user.sources.stalwart?.roleLabel == undefined) ? "bg-info/10 text-info" :
                            (user.sources.stalwart?.roleLabel !== "User (default role)" && user.sources.stalwart?.roleLabel !== "User") ? "bg-warning/10 text-warning" : 
                            "bg-info/10 text-info"}`}>
                            {user.displayName.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="grid gap-1">
                            <strong className="text-xs font-semibold text-foreground">
                              {user.displayName}
                            </strong>
                            <small className="text-xs text-muted-foreground">
                              {user.email ?? user.username}
                            </small>
                          </span>
                        </div>
                      </td>
                      <td className={tdClass}>
                        <div className="flex items-center gap-2">
                          <StateDot label="LDAP" present={user.sources.ldap} hold={user.state !== "active"} />
                          <StateDot label="Stalwart" present={Boolean(account)} hold={user.state !== "active"} />
                          {cryptpad?.hasCustomQuota ? (
                            <span
                              className="size-2.5 rounded-full bg-indigo-500"
                              title={
                                cryptpad.quota?.limit != null
                                  ? `CryptPad: custom quota (${formatBytes(cryptpad.quota.limit)})`
                                  : "CryptPad: custom quota"
                              }
                              role="img"
                              aria-label="CryptPad: custom quota"
                            />
                          ) : (
                            <StateDot label="CryptPad" present={Boolean(cryptpad)} hold={user.state !== "active"} />
                          )}
                        </div>
                      </td>
                      <td className={tdClass}>
                        {account ? (
                          <div className="flex items-center gap-1 text-xs">
                            <span className="font-medium text-foreground">
                              {account.usedDiskQuota != null
                                ? formatBytes(account.usedDiskQuota)
                                : "0 B"} /
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                placeholder="Unlimited"
                                aria-label={`Disk quota in GB for ${user.displayName}`}
                                className="h-7 w-24 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/20"
                                value={draftQuotaGb}
                                onChange={(e) =>
                                  setQuotaDrafts((current) => ({
                                    ...current,
                                    [account.id]: e.target.value,
                                  }))
                                }
                              />
                              <span className="text-muted-foreground">GB</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className={`${tdClass} pr-5`}>
                        <div className="flex items-center gap-2">
                          {account ? (
                            <>
                              <select
                                aria-label={`New role for ${user.displayName}`}
                                className="h-8 min-w-44 max-w-56 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:border-ring focus:ring-3 focus:ring-ring/20"
                                value={selected}
                                onChange={(event) =>
                                  setDrafts((current) => ({
                                    ...current,
                                    [account.id]: event.target.value,
                                  }))
                                }
                              >
                                <option value="User">User · default role</option>
                                <option value="Admin">Admin · default role</option>
                                {hasCurrentOption && (
                                  <option value={selectionKey(account.assignment)}>
                                    {account.roleLabel} · custom
                                  </option>
                                )}
                                {roles.map((role) => (
                                  <option
                                    key={role.id}
                                    value={selectionKey({
                                      "@type": "Custom",
                                      roleIds: { [role.id]: true },
                                    })}
                                  >
                                    {role.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:disabled:bg-transparent hover:disabled:text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                                onClick={() => void handleSaveRowChanges()}
                                disabled={(!roleDirty && !quotaDirty) || isSavingRow}
                                title="Save role and quota changes"
                                aria-label={`Save changes for ${user.username}`}
                              >
                                {isSavingRow ? (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
                                    <path d="M6,14q-0.82,0-1.41-0.59T4,12t0.59-1.41T6,10q0.83,0 1.41,0.59Q8,11.18 8,12T7.41,13.41T6,14Zm6,0q-0.82,0-1.41-0.59T10,12t0.59-1.41T12,10t1.41,0.59Q14,11.18 14,12t-0.59,1.41T12,14Zm6,0q-0.82,0-1.41-0.59T16,12t0.59-1.41T18,10t1.41,0.59Q20,11.18 20,12t-0.59,1.41T18,14Z" />
                                  </svg>
                                ) : (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor">
                                    <path d="M9.55,15.15l8.48-8.48q0.3-0.3 0.7-0.3t0.7,0.3q0.3,0.3 0.3,0.71T19.43,8.1l-9.18,9.2q-0.3,0.3-0.7,0.3t-0.7-0.3L4.55,13q-0.3-0.3-0.29-0.71t0.31-0.71t0.71-0.3T6,11.58l3.55,3.58Z" />
                                  </svg>
                                )}
                              </button>
                            </>
                          ) : (
                            <span className="whitespace-nowrap text-xs text-muted-foreground">
                              Waiting for Stalwart account
                            </span>
                          )}
                          {cryptpad && (
                            <button
                              type="button"
                              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                              onClick={() => void onCopyCryptPadKey(user)}
                              disabled={copyingUser === user.key}
                              title="Copy CryptPad public key"
                              aria-label={`Copy CryptPad public key for ${user.username}`}
                            >
                              <KeyIcon />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loadingUsers && visibleUsersCount > collapsedCount && (
          <button
            type="button"
            className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 border-0 border-t border-border bg-card px-5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-info"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? "Show less" : `Show all (${hiddenCount} more)`}
          </button>
        )}
        <button
          type="button"
          className="flex h-10 w-full cursor-pointer items-center gap-2 border-0 border-t border-border bg-card px-5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => void onRefresh()}
          disabled={loadingUsers}
        >
          Refresh list
        </button>
      </section>
    </div>
  );
}