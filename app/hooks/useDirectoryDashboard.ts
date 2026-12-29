"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  addReservedName,
  createValidationChain,
  deleteReservedName,
  deleteValidationChain,
  fetchDirectoryUsers,
  fetchReservedNames,
  fetchValidationChains,
  patchStalwartUserRole,
  patchStalwartUsersDiskQuota,
  setValidationChainEnabled,
} from "@/lib/client/directory/api";
import { matchesPresence, selectionFromKey, userRoleKeys } from "@/lib/client/directory/helpers";
import { bytesToGbInput, gbToBytes } from "@/lib/server/stalwart-role-access";
import type {
  DashboardSection,
  DirectoryUser,
  PresenceFilter,
  SortKey,
  StalwartRole,
  StalwartUser,
  ValidationChain,
} from "@/app/types/directory";

const COLLAPSED_COUNT = 5;

function parseGbDraftToBytes(rawValue: string): { ok: true; bytes: number | null } | { ok: false; error: string } {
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

export function useDirectoryDashboard() {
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
  const [formBusy, setFormBusy] = useState(false);
  const [activeSection, setActiveSection] = useState<DashboardSection>("users");

  // Validation chains state
  const [chains, setChains] = useState<ValidationChain[]>([]);
  const [loadingChains, setLoadingChains] = useState(true);
  const [chainFormBusy, setChainFormBusy] = useState(false);
  const [busyChainId, setBusyChainId] = useState<string | null>(null);
  const [chainEnabledInitial, setChainEnabledInitial] = useState(true);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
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
    const filtered = users.filter(
      (user) =>
        (normalizedSearch === "" ||
          [user.displayName, user.username, user.email ?? ""].some((value) =>
            value.toLowerCase().includes(normalizedSearch),
          )) &&
        matchesPresence(ldapFilter, user.inLdap) &&
        matchesPresence(stalwartFilter, !!user.stalwart) &&
        matchesPresence(cryptpadFilter, !!user.cryptpad) &&
        (roleFilter === "all" || userRoleKeys(user).includes(roleFilter)),
    );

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
      if (item.stalwart) {
        next[item.stalwart.id] = bytesToGbInput(item.stalwart.maxDiskQuota);
      }
    }
    setQuotaDrafts(next);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setError("");
    try {
      const data = await fetchDirectoryUsers();
      setUsers(data.users);
      setRoles(data.roles);
      setDrafts({});
      hydrateQuotaDrafts(data.users);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load users.");
    } finally {
      setLoadingUsers(false);
    }
  }, [hydrateQuotaDrafts]);

  const loadChains = useCallback(async () => {
    setLoadingChains(true);
    setError("");
    try {
      const items = await fetchValidationChains();
      setChains(items);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Unable to load validation chains.",
      );
    } finally {
      setLoadingChains(false);
    }
  }, []);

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
          setError(loadError instanceof Error ? loadError.message : "Unable to load users.");
        }
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });

    void fetchValidationChains()
      .then((items) => {
        if (!active) return;
        setChains(items);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error ? loadError.message : "Unable to load validation chains.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingChains(false);
      });

      void fetchReservedNames()
      .then((items) => {
        if (!active) return;
        setReservedNames(items);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error ? loadError.message : "Unable to load reserved names.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingReservedNames(false);
      });

    return () => {
      active = false;
    };
  }, [hydrateQuotaDrafts]);

  const toggleSelectAccount = useCallback((accountId: string) => {
    setSelectedAccountIds((current) =>
      current.includes(accountId)
        ? current.filter((id) => id !== accountId)
        : [...current, accountId],
    );
  }, []);

  const toggleSelectAllVisible = useCallback(() => {
    const visibleAccountIds = visibleUsers
      .map((u) => u.stalwart?.id)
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

  async function saveRole(user: StalwartUser) {
    const key = drafts[user.id];
    if (!key) return;

    setBusyUser(user.id);
    setError("");
    setMessage("");
    try {
      await patchStalwartUserRole(user.id, selectionFromKey(key));
      setMessage(`Stalwart role updated for ${user.displayName}.`);
      await loadUsers();
    } catch (roleError) {
      setError(roleError instanceof Error ? roleError.message : "Unable to update the Stalwart role.");
    } finally {
      setBusyUser(null);
    }
  }

  async function saveDiskQuota(user: StalwartUser, rawGb?: string) {
    const draftValue = rawGb ?? quotaDrafts[user.id] ?? bytesToGbInput(user.maxDiskQuota);
    const parsed = parseGbDraftToBytes(draftValue);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setBusyQuotaUser(user.id);
    setError("");
    setMessage("");
    try {
      await patchStalwartUsersDiskQuota([user.id], parsed.bytes);
      setMessage(
        parsed.bytes === null
          ? `Disk quota cleared (unlimited) for ${user.displayName}.`
          : `Disk quota updated for ${user.displayName}.`,
      );
      await loadUsers();
    } catch (quotaError) {
      setError(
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
        setError(parsed.error);
        return;
      }
      targetBytes = parsed.bytes;
    }

    setBulkQuotaBusy(true);
    setError("");
    setMessage("");
    try {
      await patchStalwartUsersDiskQuota(selectedAccountIds, targetBytes);
      setMessage(
        targetBytes === null
          ? `Disk quota cleared (unlimited) for ${selectedAccountIds.length} account(s).`
          : `Disk quota updated for ${selectedAccountIds.length} account(s).`,
      );
      setSelectedAccountIds([]);
      setBulkQuotaGb("");
      await loadUsers();
    } catch (quotaError) {
      setError(
        quotaError instanceof Error
          ? quotaError.message
          : "Unable to update disk quotas in bulk.",
      );
    } finally {
      setBulkQuotaBusy(false);
    }
  }

  async function copyCryptPadKey(user: DirectoryUser) {
    if (!user.cryptpad) return;

    setCopyingUser(user.key);
    setError("");
    setMessage("");
    try {
      await navigator.clipboard.writeText(user.cryptpad.copyValue);
      setMessage(`CryptPad public key copied for ${user.username}.`);
    } catch {
      setError("Unable to copy the CryptPad public key. Check your browser clipboard permissions.");
    } finally {
      setCopyingUser(null);
    }
  }

  async function handleCreateChain(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setChainFormBusy(true);
    setError("");
    setMessage("");

    const formData = new FormData(form);
    const validationChain = String(formData.get("validation_chain") ?? "").trim();
    const comment = String(formData.get("comment") ?? "").trim();
    const rawMaxUsage = String(formData.get("max_usage") ?? "").trim();

    const payload: {
      validation_chain: string;
      comment: string;
      enabled: boolean;
      max_usage?: number;
    } = {
      validation_chain: validationChain,
      comment,
      enabled: chainEnabledInitial,
    };

    if (rawMaxUsage !== "") {
      const parsed = Number(rawMaxUsage);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setError("Max usage must be greater than 0.");
        setChainFormBusy(false);
        return;
      }
      payload.max_usage = parsed;
    }

    try {
      const created = await createValidationChain(payload);
      form.reset();
      setChainEnabledInitial(true);
      setMessage(`Validation chain "${created.validation_chain}" created.`);
      await loadChains();
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Unable to create the validation chain.",
      );
    } finally {
      setChainFormBusy(false);
    }
  }

  async function handleDisableChain(chain: ValidationChain) {
    setBusyChainId(chain.id);
    setError("");
    setMessage("");

    try {
      await setValidationChainEnabled(chain.id, false);
      setMessage(`Validation chain "${chain.validation_chain}" disabled.`);
      await loadChains();
    } catch (disableError) {
      setError(
        disableError instanceof Error
          ? disableError.message
          : "Unable to disable the validation chain.",
      );
    } finally {
      setBusyChainId(null);
    }
  }

  async function handleEnableChain(chain: ValidationChain) {
    setBusyChainId(chain.id);
    setError("");
    setMessage("");

    try {
      await setValidationChainEnabled(chain.id, true);
      setMessage(`Validation chain "${chain.validation_chain}" enabled.`);
      await loadChains();
    } catch (enableError) {
      setError(
        enableError instanceof Error
          ? enableError.message
          : "Unable to enable the validation chain.",
      );
    } finally {
      setBusyChainId(null);
    }
  }

  async function handleDeleteChain(chain: ValidationChain) {
    setBusyChainId(chain.id);
    setError("");
    setMessage("");

    try {
      await deleteValidationChain(chain.id);
      setMessage(`Validation chain "${chain.validation_chain}" deleted.`);
      await loadChains();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete the validation chain.",
      );
    } finally {
      setBusyChainId(null);
    }
  }

  const clearFeedback = useCallback(() => {
    setError("");
    setMessage("");
  }, []);

  const [reservedNames, setReservedNames] = useState<string[]>([]);
  const [loadingReservedNames, setLoadingReservedNames] = useState(true);
  const [reservedFormBusy, setReservedFormBusy] = useState(false);
  const [busyReservedName, setBusyReservedName] = useState<string | null>(null);

  const loadReservedNames = useCallback(async () => {
    setLoadingReservedNames(true);
    setError("");
    try {
      const items = await fetchReservedNames();
      setReservedNames(items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load reserved names.");
    } finally {
      setLoadingReservedNames(false);
    }
  }, []);

  async function handleAddReservedName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const username = String(new FormData(form).get("username") ?? "").trim();

    setReservedFormBusy(true);
    setError("");
    setMessage("");
    try {
      const items = await addReservedName(username);
      setReservedNames(items);
      form.reset();
      setMessage(`Reserved username "${username.toLowerCase()}" added.`);
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : "Unable to add reserved username.");
    } finally {
      setReservedFormBusy(false);
    }
  }

  async function handleDeleteReservedName(username: string) {
    setBusyReservedName(username);
    setError("");
    setMessage("");
    try {
      const items = await deleteReservedName(username);
      setReservedNames(items);
      setMessage(`Reserved username "${username}" removed.`);
    } catch (delError) {
      setError(delError instanceof Error ? delError.message : "Unable to remove reserved username.");
    } finally {
      setBusyReservedName(null);
    }
  }

  return {
    handleDeleteReservedName,
    handleAddReservedName,
    loadReservedNames,
    reservedNames,
    loadingReservedNames,
    reservedFormBusy,
    busyReservedName,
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
    formBusy,
    setFormBusy,
    chains,
    loadingChains,
    chainFormBusy,
    busyChainId,
    chainEnabledInitial,
    setChainEnabledInitial,
    message,
    error,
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
    loadChains,
    saveRole,
    copyCryptPadKey,
    handleCreateChain,
    handleDisableChain,
    handleEnableChain,
    handleDeleteChain,
    clearFeedback,
    activeSection,
    setActiveSection,
  };
}