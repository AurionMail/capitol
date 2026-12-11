"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type RoleAssignment = {
  "@type": "User" | "Admin" | "Custom";
  roleIds?: Record<string, boolean>;
};

type StalwartRole = {
  id: string;
  name: string;
};

type StalwartUser = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  assignment: RoleAssignment;
  roleLabel: string;
};

type CryptPadQuotaInfo = {
  limit: number | null;
  plan?: string;
  note?: string;
};

type DirectoryUser = {
  key: string;
  username: string;
  displayName: string;
  email: string | null;
  inLdap: boolean;
  stalwart: StalwartUser | null;
  cryptpad: {
    copyValue: string;
    hasCustomQuota?: boolean;
    quota?: CryptPadQuotaInfo | null;
  } | null;
  createdAt: string | null;
};

type RoleSelection = {
  type: "User" | "Admin" | "Custom";
  roleIds?: string[];
};

type ValidationChain = {
  id: string;
  validation_chain: string;
  comment: string;
  usage_count: number;
  enabled: boolean;
  max_usage: number | null;
  created_at: string;
  updated_at: string;
};

// Shared classes
const cardClass = "rounded-xl border border-border bg-card text-card-foreground shadow-md";
const cardHeaderClass = "flex items-center gap-3 border-b border-border p-4 sm:p-6";
const labelClass = "grid gap-2 text-xs font-semibold text-foreground";
const inputClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/20";
const linkButtonClass =
  "cursor-pointer border-0 bg-transparent py-1 text-xs font-semibold text-info hover:underline disabled:cursor-not-allowed disabled:opacity-50";
const thClass =
  "h-10 whitespace-nowrap bg-secondary px-3 text-left text-xs font-bold tracking-wider text-muted-foreground first:pl-6";
const tdClass = "h-16 border-t border-border px-3 text-xs";

type SortKey = "name-asc" | "name-desc" | "created-desc" | "created-asc";
type PresenceFilter = "all" | "present" | "missing";

function userRoleKeys(user: DirectoryUser): string[] {
  const assignment = user.stalwart?.assignment;
  if (!assignment) return ["none"];
  if (assignment["@type"] === "Custom") {
    return Object.keys(assignment.roleIds ?? {}).map((id) => `role:${id}`);
  }
  return [assignment["@type"]];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function matchesPresence(filter: PresenceFilter, present: boolean) {
  return filter === "all" || (filter === "present") === present;
}

const selectClass =
  "h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:border-ring focus:ring-3 focus:ring-ring/20";

function StateDot({ label, present }: { label: string; present: boolean }) {
  const text = `${label}: ${present ? "present" : "missing"}`;
  return (
    <span
      className={`size-2.5 rounded-full ${present ? "bg-success" : "bg-warning"}`}
      title={text}
      role="img"
      aria-label={text}
    />
  );
}

function KeyIcon() {
  return (
    <svg className="size-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
      <path d="M4.88,14.13Q4,13.25 4,12T4.88,9.88T7,9T9.13,9.88T10,12T9.13,14.13T7,15T4.88,14.13ZM7,18q1.93,0 3.48-1.1T12.65,14H13l1.3,1.3q0.15,0.15 0.32,0.21T15,15.58t0.38-0.06T15.7,15.3L17,14l1.75,1.38q0.15,0.13 0.34,0.19t0.39,0.04t0.36-0.11t0.29-0.24l2.25-2.58q0.13-0.15 0.19-0.32t0.06-0.38q0-0.2-0.07-0.36t-0.2-0.29L21.33,10.3q-0.15-0.15-0.34-0.22T20.6,10H12.65q-0.6-1.7-2.11-2.85T7,6Q4.5,6 2.75,7.75T1,12t1.75,4.25T7,18Z" />
    </svg>
  );
}

function selectionKey(assignment: RoleAssignment) {
  if (assignment["@type"] !== "Custom") return assignment["@type"];
  return `Custom:${encodeURIComponent(JSON.stringify(Object.keys(assignment.roleIds ?? {})))}`;
}

function selectionFromKey(key: string): RoleSelection {
  if (key === "User" || key === "Admin") return { type: key };
  const encoded = key.slice("Custom:".length);
  return { type: "Custom", roleIds: JSON.parse(decodeURIComponent(encoded)) as string[] };
}

async function fetchDirectoryUsers(): Promise<{ users: DirectoryUser[]; roles: StalwartRole[] }> {
  const response = await fetch("/api/users", { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to load users.");
  return data as { users: DirectoryUser[]; roles: StalwartRole[] };
}

async function fetchValidationChains(): Promise<ValidationChain[]> {
  const response = await fetch("/api/validation-chains", { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to load validation chains.");
  return (data.items ?? []) as ValidationChain[];
}

export default function Home() {
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [roles, setRoles] = useState<StalwartRole[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [copyingUser, setCopyingUser] = useState<string | null>(null);
  const [formBusy, setFormBusy] = useState(false);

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
  const COLLAPSED_COUNT = 5;

  const normalizedSearch = search.trim().toLowerCase();
  const filtersActive =
    ldapFilter !== "all" || stalwartFilter !== "all" || cryptpadFilter !== "all" || roleFilter !== "all" || normalizedSearch !== "" ;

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

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setError("");
    try {
      const data = await fetchDirectoryUsers();
      setUsers(data.users);
      setRoles(data.roles);
      setDrafts({});
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load users.");
    } finally {
      setLoadingUsers(false);
    }
  }, []);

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

    return () => {
      active = false;
    };
  }, []);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormBusy(true);
    setMessage("");
    setError("");

    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/ldap/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to create the LDAP user.");
      form.reset();
      setMessage("LDAP user created.");
      await loadUsers();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create the LDAP user.");
    } finally {
      setFormBusy(false);
    }
  }

  async function saveRole(user: StalwartUser) {
    const key = drafts[user.id];
    if (!key) return;

    setBusyUser(user.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/stalwart/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selectionFromKey(key)),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to update the Stalwart role.");
      setMessage(`Stalwart role updated for ${user.displayName}.`);
      await loadUsers();
    } catch (roleError) {
      setError(roleError instanceof Error ? roleError.message : "Unable to update the Stalwart role.");
    } finally {
      setBusyUser(null);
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
      const response = await fetch("/api/validation-chains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Unable to create the validation chain.");
      }
      form.reset();
      setChainEnabledInitial(true);
      setMessage(`Validation chain "${data.validation_chain}" created.`);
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
      const response = await fetch(`/api/validation-chains/${encodeURIComponent(chain.id)}/disable`, {
        method: "PATCH",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Unable to disable the validation chain.");
      }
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
      const response = await fetch(`/api/validation-chains/${encodeURIComponent(chain.id)}/enable`, {
        method: "PATCH",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Unable to enable the validation chain.");
      }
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
      const response = await fetch(`/api/validation-chains/${encodeURIComponent(chain.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        let errMsg = "Unable to delete the validation chain.";
        try {
          const data = await response.json();
          if (data?.error) errMsg = data.error;
        } catch {
          // 204 has no body; non-204 non-JSON falls back to default message
        }
        throw new Error(errMsg);
      }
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

  return (
    <main className="mx-auto min-h-screen max-w-7xl bg-bg px-4 pb-6 text-foreground sm:px-6 sm:pb-8 lg:px-12 lg:pb-9">
      <header className="flex h-16 items-center justify-between border-b border-border sm:h-20">
        <Link className="flex items-center gap-3 text-sm font-medium tracking-widest text-foreground no-underline" href="/" aria-label="Aurion Capitol home">
          <span className="grid size-8 place-items-center rounded-lg bg-primary font-sans text-lg font-extrabold text-primary-foreground">A</span>
          <span>Aurion <b>Capitol</b></span>
        </Link>
        <div className="flex items-center">
          <form action="/api/auth/logout" method="post">
            <button className="cursor-pointer border-0 bg-transparent text-xs text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50" type="submit">Sign out</button>
          </form>
        </div>
      </header>

      {(error || message) && (
        <div className={`relative mt-2 mb-5 rounded-md px-3.5 py-3 pr-10 text-xs ${error ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`} role="status">
          {error || message}
          <button className="absolute top-1.5 right-3 cursor-pointer border-0 bg-transparent text-xl text-current disabled:cursor-not-allowed disabled:opacity-50" aria-label="Dismiss message" onClick={() => { setError(""); setMessage(""); }}>×</button>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <section className={cardClass}>
          <div className={cardHeaderClass}>
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-warning/10 text-2xl text-warning">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M18,11H16q-0.42,0-0.71-0.29Q15,10.43 15,10q0-0.43 0.29-0.71T16,9h2V7q0-0.43 0.29-0.71T19,6t0.71,0.29T20,7V9h2q0.43,0 0.71,0.29T23,10t-0.29,0.71T22,11H20v2q0,0.42-0.29,0.71T19,14t-0.71-0.29Q18,13.43 18,13V11ZM6.18,10.83Q5,9.65 5,8T6.18,5.18T9,4t2.83,1.18T13,8t-1.17,2.82T9,12T6.18,10.83ZM1,18V17.2q0-0.85 0.44-1.56q0.44-0.71 1.16-1.09q1.55-0.78 3.15-1.16T9,13t3.25,0.39t3.15,1.16q0.72,0.38 1.16,1.09T17,17.2V18q0,0.82-0.59,1.41T15,20H3q-0.82,0-1.41-0.59T1,18Z" /></svg>
            </div>
            <div>
              <h2 className="m-0 text-base font-bold tracking-tight">Create an Aurion user</h2>
              <p className="mt-1 mb-0 text-xs text-muted-foreground">This create a LDAP user to the configured organizational unit.</p>
            </div>
          </div>

          <form onSubmit={createUser} className="grid gap-4 p-4 sm:p-6">
            <label className={labelClass}>
              Username
              <span className="text-xs font-normal tracking-wider text-muted-foreground">OPTIONAL</span>
              <input className={inputClass} name="username" maxLength={64} placeholder="e.g. jane.doe" autoComplete="username" />
            </label>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <label className={labelClass}>
                First name
                <span className="text-xs font-normal tracking-wider text-muted-foreground">OPTIONAL</span>
                <input className={inputClass} name="firstName" maxLength={100} placeholder="Jane" autoComplete="given-name" />
              </label>
              <label className={labelClass}>
                Last name
                <span className="text-xs font-normal tracking-wider text-muted-foreground">OPTIONAL</span>
                <input className={inputClass} name="lastName" maxLength={100} placeholder="Doe" autoComplete="family-name" />
              </label>
            </div>
            <label className={labelClass}>
              <span className="flex items-center justify-between">
                Email address
              </span>
              <input className={inputClass} name="email" type="email" required maxLength={254} placeholder="jane.doe@example.com" autoComplete="email" />
            </label>
            <label className={labelClass}>
              Password
              <input className={inputClass} name="password" type="password" required minLength={8} autoComplete="new-password" />
              <small className="text-xs font-normal text-muted-foreground">At least 8 characters.</small>
            </label>
            <button className="mt-1 flex h-10 cursor-pointer items-center justify-center gap-3 rounded-md border-0 bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50" type="submit" disabled={formBusy}>
              {formBusy ? "Creating…" : "Create account"}
            </button>
          </form>
        </section>

        <section className={`${cardClass} overflow-hidden lg:col-span-2`}>
          <div className={cardHeaderClass}>
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-destructive/10 text-xl text-destructive">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M5.85,17.1q1.27-0.98 2.85-1.54T12,15t3.3,0.56t2.85,1.54q0.88-1.03 1.36-2.33T20,12q0-3.33-2.34-5.66T12,4Q8.68,4 6.34,6.34T4,12q0,1.47 0.49,2.78q0.49,1.3 1.36,2.33Zm3.66-5.11Q8.5,10.98 8.5,9.5q0-1.48 1.01-2.49T12,6t2.49,1.01T15.5,9.5t-1.01,2.49T12,13q-1.47,0-2.49-1.01ZM12,22q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Z" /></svg>
            </div>
            <div className="flex flex-1 items-center justify-between">
              <div>
                <h2 className="m-0 text-base font-bold tracking-tight">Aurion users</h2>
                <p className="mt-1 mb-0 text-xs text-muted-foreground">Accounts are matched by username, email address, or name.</p>
              </div>
              {!loadingUsers && <span className="grid size-6 min-w-6 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{filtersActive ? `${visibleUsers.length}/${users.length}` : users.length}</span>}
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
                <select className={selectClass} value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
                  <option value="name-asc">Name (A → Z)</option>
                  <option value="name-desc">Name (Z → A)</option>
                  <option value="created-desc">Newest LDAP account first</option>
                  <option value="created-asc">Oldest LDAP account first</option>
                </select>
              </label>

              {([
                ["LDAP", ldapFilter, setLdapFilter],
                ["Stalwart", stalwartFilter, setStalwartFilter],
                ["CryptPad", cryptpadFilter, setCryptpadFilter],
              ] as const).map(([label, value, setValue]) => (
                <label key={label} className="grid gap-1 text-xs font-semibold text-foreground">
                  {label}
                  <select className={selectClass} value={value} onChange={(e) => setValue(e.target.value as PresenceFilter)}>
                    <option value="all">All</option>
                    <option value="present">Present</option>
                    <option value="missing">Missing</option>
                  </select>
                </label>
              ))}

              <label className="grid gap-1 text-xs font-semibold text-foreground">
                Role
                <select className={selectClass} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                  <option value="all">All roles</option>
                  <option value="User">User · default role</option>
                  <option value="Admin">Admin · default role</option>
                  {roles.map((role) => (
                    <option key={role.id} value={`role:${role.id}`}>{role.name}</option>
                  ))}
                  <option value="none">No Stalwart account</option>
                </select>
              </label>

              {filtersActive && (
                <button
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

          {loadingUsers ? (
            <div className="px-5 py-9 text-center text-sm text-muted-foreground">Loading users…</div>
          ) : users.length === 0 ? (
            <div className="px-5 py-9 text-center text-sm text-muted-foreground">No Stalwart users found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr>
                    <th className={thClass}>USER</th>
                    <th className={thClass}>STATE</th>
                    <th className={thClass}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedUsers.map((user) => {
                    const account = user.stalwart;
                    const selected = account
                      ? drafts[account.id] ?? selectionKey(account.assignment)
                      : "";
                    const hasCurrentOption = account?.assignment["@type"] === "Custom" &&
                      Object.keys(account.assignment.roleIds ?? {}).length > 1;
                    return (
                      <tr key={user.key}>
                        <td className={`${tdClass} first:pl-6`}>
                          <div className="flex min-w-36 items-center gap-2.5">
                            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-info/10 font-sans text-xs font-bold text-info">{user.displayName.slice(0, 1).toUpperCase()}</span>
                            <span className="grid gap-1"><strong className="text-xs font-semibold text-foreground">{user.displayName}</strong><small className="text-xs text-muted-foreground">{user.email ?? user.username}</small></span>
                          </div>
                        </td>
                        <td className={tdClass}>
                          <div className="flex items-center gap-2">
                            <StateDot label="LDAP" present={user.inLdap} />
                            <StateDot label="Stalwart" present={!!account} />
                            {user.cryptpad?.hasCustomQuota ? (
                              <span
                                className="size-2.5 rounded-full bg-indigo-500"
                                title={
                                  user.cryptpad.quota?.limit != null
                                    ? `CryptPad: custom quota (${formatBytes(user.cryptpad.quota.limit)})`
                                    : "CryptPad: custom quota"
                                }
                                role="img"
                                aria-label="CryptPad: custom quota"
                              />
                            ) : (
                              <StateDot label="CryptPad" present={!!user.cryptpad} />
                            )}
                          </div>
                        </td>
                        <td className={`${tdClass} pr-5`}>
                          <div className="flex items-center gap-2">
                            {account ? (
                              <>
                                <select
                                  aria-label={`New role for ${user.displayName}`}
                                  className="h-8 min-w-44 max-w-56 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:border-ring focus:ring-3 focus:ring-ring/20"
                                  value={selected}
                                  onChange={(event) => setDrafts((current) => ({ ...current, [account.id]: event.target.value }))}
                                >
                                  <option value="User">User · default role</option>
                                  <option value="Admin">Admin · default role</option>
                                  {hasCurrentOption && <option value={selectionKey(account.assignment)}>{account.roleLabel} · custom</option>}
                                  {roles.map((role) => (
                                    <option key={role.id} value={selectionKey({ "@type": "Custom", roleIds: { [role.id]: true } })}>
                                      {role.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:disabled:bg-transparent hover:disabled:text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                                  onClick={() => void saveRole(account)}
                                  disabled={!drafts[account.id] || drafts[account.id] === selectionKey(account.assignment) || busyUser === account.id}
                                  title="change user role"
                                  aria-label={`change for ${user.username}`}
                                >
                                  {busyUser === account.id ? <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M6,14q-0.82,0-1.41-0.59T4,12t0.59-1.41T6,10q0.83,0 1.41,0.59Q8,11.18 8,12T7.41,13.41T6,14Zm6,0q-0.82,0-1.41-0.59T10,12t0.59-1.41T12,10t1.41,0.59Q14,11.18 14,12t-0.59,1.41T12,14Zm6,0q-0.82,0-1.41-0.59T16,12t0.59-1.41T18,10t1.41,0.59Q20,11.18 20,12t-0.59,1.41T18,14Z" /></svg> : <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M9.55,15.15l8.48-8.48q0.3-0.3 0.7-0.3t0.7,0.3q0.3,0.3 0.3,0.71T19.43,8.1l-9.18,9.2q-0.3,0.3-0.7,0.3t-0.7-0.3L4.55,13q-0.3-0.3-0.29-0.71t0.31-0.71t0.71-0.3T6,11.58l3.55,3.58Z" /></svg>}
                                </button>
                              </>
                            ) : (
                              <span className="whitespace-nowrap text-xs text-muted-foreground">Waiting for Stalwart account</span>
                            )}
                            {user.cryptpad && (
                              <button
                                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                                onClick={() => void copyCryptPadKey(user)}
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
          {!loadingUsers && visibleUsers.length > COLLAPSED_COUNT && (
            <button
              type="button"
              className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 border-0 border-t border-border bg-card px-5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-info"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
            >
              {expanded ? "Show less" : `Show all (${hiddenCount} more)`}
            </button>
          )}
          <button className="flex h-10 w-full cursor-pointer items-center gap-2 border-0 border-t border-border bg-card px-5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50" onClick={() => void loadUsers()} disabled={loadingUsers}>
             Refresh list
          </button>
        </section>
      </div>

      {/* Validation Chains Management Panel */}
      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <section className={cardClass}>
          <div className={cardHeaderClass}>
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-info/10 text-sm font-bold text-info">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M11,13v3q0,0.43 0.29,0.71T12,17t0.71-0.29Q13,16.43 13,16V13h3q0.43,0 0.71-0.29Q17,12.43 17,12t-0.29-0.71T16,11H13V8q0-0.43-0.29-0.71T12,7T11.29,7.29T11,8v3H8q-0.42,0-0.71,0.29T7,12t0.29,0.71T8,13h3ZM5,21q-0.83,0-1.41-0.59T3,19V5Q3,4.17 3.59,3.59T5,3H19q0.83,0 1.41,0.59T21,5V19q0,0.82-0.59,1.41T19,21H5Z"/></svg>
            </div>
            <div>
              <h2 className="m-0 text-base font-bold tracking-tight">Create validation chain</h2>
              <p className="mt-1 mb-0 text-xs text-muted-foreground">
                Create a unique validation or referral chain code.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateChain} className="grid gap-4 p-4 sm:p-6">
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
                checked={chainEnabledInitial}
                onChange={(e) => setChainEnabledInitial(e.target.checked)}
                className="size-4 rounded border-input"
              />
              Enabled immediately
            </label>

            <button
              className="mt-1 flex h-10 cursor-pointer items-center justify-center gap-3 rounded-md border-0 bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              type="submit"
              disabled={chainFormBusy}
            >
              {chainFormBusy ? "Creating…" : "Create chain"}
            </button>
          </form>
        </section>

        <section className={`${cardClass} overflow-hidden lg:col-span-2`}>
          <div className={cardHeaderClass}>
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-warning/10 text-sm font-bold text-warning">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M7,17q-2.07,0-3.54-1.46T2,12Q2,9.92 3.46,8.46T7,7h3q0.43,0 0.71,0.29T11,8q0,0.42-0.29,0.71T10,9H7Q5.75,9 4.88,9.88T4,12t0.88,2.13T7,15h3q0.43,0 0.71,0.29T11,16t-0.29,0.71T10,17H7Zm2-4q-0.42,0-0.71-0.29Q8,12.43 8,12t0.29-0.71Q8.58,11 9,11h6q0.43,0 0.71,0.29T16,12t-0.29,0.71T15,13H9Zm5,4q-0.42,0-0.71-0.29Q13,16.43 13,16t0.29-0.71T14,15h3q1.25,0 2.13-0.88T20,12T19.13,9.88T17,9H14q-0.42,0-0.71-0.29T13,8q0-0.43 0.29-0.71T14,7h3q2.07,0 3.54,1.46T22,12t-1.46,3.54T17,17H14Z"/></svg>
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
                            <StateDot label="Enabled" present={chain.enabled} />
                            <span className="text-xs text-foreground">
                              {chain.enabled ? "Enabled" : "Disabled"}
                            </span>
                          </div>
                        </td>
                        <td className={`${tdClass} pr-5`}>
                          <div className="flex items-center gap-2">
                            {chain.enabled ? 
                            <button
                              type="button"
                              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:disabled:bg-transparent hover:disabled:text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                              disabled={!chain.enabled || isBusy}
                              onClick={() => void handleDisableChain(chain)}
                            >
                              {isBusy ? <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M6,14q-0.82,0-1.41-0.59T4,12t0.59-1.41T6,10q0.83,0 1.41,0.59Q8,11.18 8,12T7.41,13.41T6,14Zm6,0q-0.82,0-1.41-0.59T10,12t0.59-1.41T12,10t1.41,0.59Q14,11.18 14,12t-0.59,1.41T12,14Zm6,0q-0.82,0-1.41-0.59T16,12t0.59-1.41T18,10t1.41,0.59Q20,11.18 20,12t-0.59,1.41T18,14Z" /></svg> : <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M9,16h6q0.43,0 0.71-0.29T16,15V9q0-0.43-0.29-0.71T15,8H9Q8.58,8 8.29,8.29T8,9v6q0,0.42 0.29,0.71Q8.58,16 9,16Zm3,6q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Z"/></svg>}
                            </button> :
                            <button
                              type="button"
                              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:disabled:bg-transparent hover:disabled:text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                              disabled={chain.enabled || isBusy}
                              onClick={() => void handleEnableChain(chain)}
                            >
                              {isBusy ? <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M6,14q-0.82,0-1.41-0.59T4,12t0.59-1.41T6,10q0.83,0 1.41,0.59Q8,11.18 8,12T7.41,13.41T6,14Zm6,0q-0.82,0-1.41-0.59T10,12t0.59-1.41T12,10t1.41,0.59Q14,11.18 14,12t-0.59,1.41T12,14Zm6,0q-0.82,0-1.41-0.59T16,12t0.59-1.41T18,10t1.41,0.59Q20,11.18 20,12t-0.59,1.41T18,14Z" /></svg> : <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M10.6,13.8L8.45,11.65q-0.28-0.27-0.7-0.27q-0.42,0-0.7,0.27q-0.28,0.28-0.28,0.7q0,0.42 0.28,0.7L9.9,15.9q0.3,0.3 0.7,0.3t0.7-0.3l5.65-5.65q0.28-0.28 0.28-0.7q0-0.42-0.28-0.7q-0.27-0.28-0.7-0.28t-0.7,0.28L10.6,13.8ZM12,22q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Z"/></svg>}
                            </button>
                            }
                            <button
                              type="button"
                              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:disabled:bg-transparent hover:disabled:text-muted-foreground hover:bg-secondary hover:text-info disabled:cursor-not-allowed disabled:opacity-50"
                              disabled={isBusy}
                              onClick={() => void handleDeleteChain(chain)}
                            >
                              {isBusy ? <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M6,14q-0.82,0-1.41-0.59T4,12t0.59-1.41T6,10q0.83,0 1.41,0.59Q8,11.18 8,12T7.41,13.41T6,14Zm6,0q-0.82,0-1.41-0.59T10,12t0.59-1.41T12,10t1.41,0.59Q14,11.18 14,12t-0.59,1.41T12,14Zm6,0q-0.82,0-1.41-0.59T16,12t0.59-1.41T18,10t1.41,0.59Q20,11.18 20,12t-0.59,1.41T18,14Z" /></svg> : <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="currentColor"><path d="M7,21q-0.82,0-1.41-0.59T5,19V6Q4.58,6 4.29,5.71Q4,5.43 4,5T4.29,4.29T5,4H9Q9,3.57 9.29,3.29Q9.58,3 10,3h4q0.43,0 0.71,0.29T15,4h4q0.43,0 0.71,0.29T20,5T19.71,5.71T19,6V19q0,0.82-0.59,1.41T17,21H7Zm5-7.1l1.9,1.9q0.28,0.28 0.7,0.28t0.7-0.28q0.28-0.27 0.28-0.7T15.3,14.4l-1.9-1.9l1.9-1.9q0.28-0.28 0.28-0.7q0-0.42-0.28-0.7T14.6,8.92T13.9,9.2L12,11.1L10.1,9.2Q9.83,8.92 9.4,8.92T8.7,9.2T8.43,9.9q0,0.43 0.28,0.7l1.9,1.9L8.7,14.4q-0.28,0.28-0.28,0.7T8.7,15.8q0.27,0.28 0.7,0.28t0.7-0.28L12,13.9Z"/></svg>}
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
            onClick={() => void loadChains()}
            disabled={loadingChains}
          >
            Refresh chains
          </button>
        </section>
      </div>
    </main>
  );
}