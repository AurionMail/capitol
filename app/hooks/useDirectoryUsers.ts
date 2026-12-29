"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchDirectoryUsers,
  patchStalwartUserRole,
  patchStalwartUsersDiskQuota,
} from "@/lib/client/directory/api";
import { matchesPresence, selectionFromKey, userRoleKeys } from "@/lib/client/directory/helpers";
import type {
  DirectoryUser,
  PresenceFilter,
  SortKey,
  StalwartRole,
  StalwartUserData,
} from "@/lib/server/directory/types";

const COLLAPSED_COUNT = 5;
const BYTES_PER_GB = 1024 ** 3;

function bytesToGbInput(bytes: number | null): string {
  if (bytes == null || !Number.isFinite(bytes)) return "";
  const gb = bytes / BYTES_PER_GB;
  return Number(gb.toFixed(2)).toString();
}

export function gbToBytes(gb: number): number {
  return Math.round(gb * BYTES_PER_GB);
}

export interface FeedbackCallbacks {
  onMessage: (msg: string) => void;
  onError: (err: string) => void;
  onClear: () => void;
}

function parseGbDraftToBytes(
  rawValue: string,
): { ok: true; bytes: number | null } | { ok: false; error: string } {
  const trimmed = rawValue.trim().replace(",", ".");
  if (trimmed === "") {
    return { ok: true, bytes: null };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { ok: false, error: "Quota must be a positive number in GB (or empty for unlimited)." };
  }
  return { ok: true, bytes: gbToBytes(parsed) };
}

export function useDirectoryUsers({ onMessage, onError, onClear }: FeedbackCallbacks) {
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [roles, setRoles] = useState<StalwartRole[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [quotaDrafts, setQuotaDrafts] = useState<Record<string, string>>({});
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [bulkQuotaGb, setBulkQuotaGb] = useState("");
  const [bulkQuotaBusy, setBulkQuotaBusy] = useState(false);

  const [loadingUsers, setLoadingUsers] = useState(true);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [busyQuotaUser, setBusyQuotaUser] = useState<string | null>(null);
  const [copyingUser, setCopyingUser] = useState<string | null>(null);

  const [sortKey, setSortKey] = useState<SortKey>("name-asc");
  const [ldapFilter, setLdapFilter] = useState<PresenceFilter>("all");
  const [stalwartFilter, setStalwartFilter] = useState<PresenceFilter>("all");
  const [cryptpadFilter, setCryptpadFilter] = useState<PresenceFilter>("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);

  const normalizedSearch = search.trim().toLowerCase();
  const filtersActive =
    ldapFilter !== "all" ||
    stalwartFilter !== "all" ||
    cryptpadFilter !== "all" ||
    roleFilter !== "all" ||
    normalizedSearch !== "";

  const visibleUsers = useMemo(() => {
    const filtered = users.filter((user) => {
      const stalwart = user.sources.stalwart;
      const cryptpad = user.sources.cryptpad;

      return (
        (normalizedSearch === "" ||
          [user.displayName, user.username, user.email ?? ""].some((value) =>
            value.toLowerCase().includes(normalizedSearch),
          )) &&
        matchesPresence(ldapFilter, user.sources.ldap) &&
        matchesPresence(stalwartFilter, Boolean(stalwart)) &&
        matchesPresence(cryptpadFilter, Boolean(cryptpad)) &&
        (roleFilter === "all" || userRoleKeys(user).includes(roleFilter))
      );
    });

    return filtered.sort((a, b) => {
      if (sortKey === "name-asc") return a.displayName.localeCompare(b.displayName);
      if (sortKey === "name-desc") return b.displayName.localeCompare(a.displayName);

      if (!a.createdAt && !b.createdAt) return a.displayName.localeCompare(b.displayName);
      if (!a.createdAt) return 1;
      if (!b.createdAt) return -1;
      const diff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
      return sortKey === "created-asc" ? diff : -diff;
    });
  }, [users, sortKey, normalizedSearch, ldapFilter, stalwartFilter, cryptpadFilter, roleFilter]);

  const displayedUsers = expanded ? visibleUsers : visibleUsers.slice(0, COLLAPSED_COUNT);
  const hiddenCount = visibleUsers.length - displayedUsers.length;

  const hydrateQuotaDrafts = useCallback((items: DirectoryUser[]) => {
    const next: Record<string, string> = {};
    for (const item of items) {
      const stalwart = item.sources.stalwart;
      if (stalwart) {
        next[stalwart.id] = bytesToGbInput(stalwart.maxDiskQuota);
      }
    }
    setQuotaDrafts(next);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    onError("");
    try {
      const data = await fetchDirectoryUsers();
      setUsers(data.users);
      setRoles(data.roles);
      setDrafts({});
      hydrateQuotaDrafts(data.users);
    } catch (loadError) {
      onError(loadError instanceof Error ? loadError.message : "Unable to load users.");
    } finally {
      setLoadingUsers(false);
    }
  }, [hydrateQuotaDrafts, onError]);

  useEffect(() => {
    let active = true;
    void fetchDirectoryUsers()
      .then((data) => {
        if (!active) return;
        setUsers(data.users);
        setRoles(data.roles);
        setDrafts({});
        hydrateQuotaDrafts(data.users);
      })
      .catch((loadError: unknown) => {
        if (active) {
          onError(loadError instanceof Error ? loadError.message : "Unable to load users.");
        }
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });

    return () => {
      active = false;
    };
  }, [hydrateQuotaDrafts, onError]);

  const toggleSelectAccount = useCallback((accountId: string) => {
    setSelectedAccountIds((current) =>
      current.includes(accountId)
        ? current.filter((id) => id !== accountId)
        : [...current, accountId],
    );
  }, []);

  const toggleSelectAllVisible = useCallback(() => {
    const visibleAccountIds = visibleUsers
      .map((u) => u.sources.stalwart?.id)
      .filter((id): id is string => Boolean(id));

    setSelectedAccountIds((current) => {
      const allSelected =
        visibleAccountIds.length > 0 &&
        visibleAccountIds.every((id) => current.includes(id));
      if (allSelected) {
        return current.filter((id) => !visibleAccountIds.includes(id));
      }
      return Array.from(new Set([...current, ...visibleAccountIds]));
    });
  }, [visibleUsers]);

  const clearSelectedAccounts = useCallback(() => {
    setSelectedAccountIds([]);
  }, []);

  async function saveRole(user: StalwartUserData) {
    const key = drafts[user.id];
    if (!key) return;

    setBusyUser(user.id);
    onClear();
    try {
      await patchStalwartUserRole(user.id, selectionFromKey(key));
      onMessage(`Stalwart role updated for ${user.displayName}.`);
      await loadUsers();
    } catch (roleError) {
      onError(roleError instanceof Error ? roleError.message : "Unable to update the Stalwart role.");
    } finally {
      setBusyUser(null);
    }
  }

  async function saveDiskQuota(user: StalwartUserData, rawGb?: string) {
    const draftValue = rawGb ?? quotaDrafts[user.id] ?? bytesToGbInput(user.maxDiskQuota);
    const parsed = parseGbDraftToBytes(draftValue);
    if (!parsed.ok) {
      onError(parsed.error);
      return;
    }

    setBusyQuotaUser(user.id);
    onClear();
    try {
      await patchStalwartUsersDiskQuota([user.id], parsed.bytes);
      onMessage(
        parsed.bytes === null
          ? `Disk quota cleared (unlimited) for ${user.displayName}.`
          : `Disk quota updated for ${user.displayName}.`,
      );
      await loadUsers();
    } catch (quotaError) {
      onError(
        quotaError instanceof Error ? quotaError.message : "Unable to update the disk quota.",
      );
    } finally {
      setBusyQuotaUser(null);
    }
  }

  async function saveBulkDiskQuota(overrideBytes?: number | null) {
    if (selectedAccountIds.length === 0) return;

    let targetBytes: number | null;
    if (overrideBytes !== undefined) {
      targetBytes = overrideBytes;
    } else {
      const parsed = parseGbDraftToBytes(bulkQuotaGb);
      if (!parsed.ok) {
        onError(parsed.error);
        return;
      }
      targetBytes = parsed.bytes;
    }

    setBulkQuotaBusy(true);
    onClear();
    try {
      await patchStalwartUsersDiskQuota(selectedAccountIds, targetBytes);
      onMessage(
        targetBytes === null
          ? `Disk quota cleared (unlimited) for ${selectedAccountIds.length} account(s).`
          : `Disk quota updated for ${selectedAccountIds.length} account(s).`,
      );
      setSelectedAccountIds([]);
      setBulkQuotaGb("");
      await loadUsers();
    } catch (quotaError) {
      onError(
        quotaError instanceof Error
          ? quotaError.message
          : "Unable to update disk quotas in bulk.",
      );
    } finally {
      setBulkQuotaBusy(false);
    }
  }

  async function copyCryptPadKey(user: DirectoryUser) {
    const cryptpad = user.sources.cryptpad;
    if (!cryptpad) return;

    setCopyingUser(user.key);
    onClear();
    try {
      await navigator.clipboard.writeText(cryptpad.copyValue);
      onMessage(`CryptPad public key copied for ${user.username}.`);
    } catch {
      onError("Unable to copy the CryptPad public key. Check your browser clipboard permissions.");
    } finally {
      setCopyingUser(null);
    }
  }

  return {
    users,
    roles,
    drafts,
    setDrafts,
    quotaDrafts,
    setQuotaDrafts,
    selectedAccountIds,
    toggleSelectAccount,
    toggleSelectAllVisible,
    clearSelectedAccounts,
    bulkQuotaGb,
    setBulkQuotaGb,
    bulkQuotaBusy,
    busyQuotaUser,
    saveDiskQuota,
    saveBulkDiskQuota,
    loadingUsers,
    busyUser,
    copyingUser,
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
    search,
    setSearch,
    expanded,
    setExpanded,
    filtersActive,
    visibleUsers,
    displayedUsers,
    hiddenCount,
    loadUsers,
    saveRole,
    copyCryptPadKey,
  };
}