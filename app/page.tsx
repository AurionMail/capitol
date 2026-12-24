"use client";

import { CreateValidationChainCard } from "@/app/components/directory/CreateValidationChainCard";
import { DashboardHeader } from "@/app/components/directory/DashboardHeader";
import { UsersCard } from "@/app/components/directory/UsersCard";
import { ValidationChainsCard } from "@/app/components/directory/ValidationChainsCard";
import { useDirectoryDashboard } from "@/app/hooks/useDirectoryDashboard";

const COLLAPSED_COUNT = 5;

export default function Home() {
  const {
    users,
    visibleUsers,
    displayedUsers,
    hiddenCount,
    roles,
    drafts,
    setDrafts,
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
    chains,
    loadingChains,
    chainFormBusy,
    busyChainId,
    chainEnabledInitial,
    setChainEnabledInitial,
    message,
    error,
    clearFeedback,
    loadUsers,
    loadChains,
    saveRole,
    copyCryptPadKey,
    handleCreateChain,
    handleDisableChain,
    handleEnableChain,
    handleDeleteChain,
  } = useDirectoryDashboard();

  return (
    <main className="mx-auto min-h-screen max-w-7xl bg-bg px-4 pb-6 text-foreground sm:px-6 sm:pb-8 lg:px-12 lg:pb-9">
      <DashboardHeader error={error} message={message} onClearFeedback={clearFeedback} />

      <UsersCard
        users={users}
        displayedUsers={displayedUsers}
        visibleUsersCount={visibleUsers.length}
        hiddenCount={hiddenCount}
        collapsedCount={COLLAPSED_COUNT}
        roles={roles}
        drafts={drafts}
        setDrafts={setDrafts}
        loadingUsers={loadingUsers}
        busyUser={busyUser}
        copyingUser={copyingUser}
        filtersActive={filtersActive}
        search={search}
        setSearch={setSearch}
        sortKey={sortKey}
        setSortKey={setSortKey}
        ldapFilter={ldapFilter}
        setLdapFilter={setLdapFilter}
        stalwartFilter={stalwartFilter}
        setStalwartFilter={setStalwartFilter}
        cryptpadFilter={cryptpadFilter}
        setCryptpadFilter={setCryptpadFilter}
        roleFilter={roleFilter}
        setRoleFilter={setRoleFilter}
        expanded={expanded}
        setExpanded={setExpanded}
        onSaveRole={saveRole}
        onCopyCryptPadKey={copyCryptPadKey}
        onRefresh={loadUsers}
      />

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <CreateValidationChainCard
          enabledInitial={chainEnabledInitial}
          setEnabledInitial={setChainEnabledInitial}
          busy={chainFormBusy}
          onSubmit={handleCreateChain}
        />

        <ValidationChainsCard
          chains={chains}
          loadingChains={loadingChains}
          busyChainId={busyChainId}
          onDisable={handleDisableChain}
          onEnable={handleEnableChain}
          onDelete={handleDeleteChain}
          onRefresh={loadChains}
        />
      </div>
    </main>
  );
}