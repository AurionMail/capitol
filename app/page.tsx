"use client";

import { DashboardHeader } from "@/app/components/directory/DashboardHeader";
import { DashboardSidebar } from "@/app/components/directory/DashboardSideBar";
import { ReservedNamesSection } from "@/app/components/directory/ReservedNamesSection";
import { UsersCard } from "@/app/components/directory/UsersCard";
import { ValidationChainsSection } from "@/app/components/directory/ValidationChainSection";
import { useDirectoryDashboard } from "@/app/hooks/useDirectoryDashboard";

const COLLAPSED_COUNT = 5;

export default function Home() {
  const {
    activeSection,
    setActiveSection,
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
    reservedNames,
    loadingReservedNames,
    reservedFormBusy,
    busyReservedName,
    message,
    error,
    clearFeedback,
    loadUsers,
    loadChains,
    loadReservedNames,
    saveRole,
    copyCryptPadKey,
    handleCreateChain,
    handleDisableChain,
    handleEnableChain,
    handleDeleteChain,
    handleAddReservedName,
    handleDeleteReservedName,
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
  } = useDirectoryDashboard();

  return (
    <main className="mx-auto min-h-screen max-w-7xl bg-bg px-4 pb-6 text-foreground sm:px-6 sm:pb-8 lg:px-12 lg:pb-9">
      <DashboardHeader error={error} message={message} onClearFeedback={clearFeedback} />

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <DashboardSidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          usersCount={users.length}
          chainsCount={chains.length}
          reservedNamesCount={reservedNames.length}
          loadingUsers={loadingUsers}
          loadingChains={loadingChains}
          loadingReservedNames={loadingReservedNames}
        />

        <div className="min-w-0">
          {activeSection === "users" && (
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
              quotaDrafts={quotaDrafts}
              setQuotaDrafts={setQuotaDrafts}
              selectedAccountIds={selectedAccountIds}
              onToggleSelectAccount={toggleSelectAccount}
              onToggleSelectAllVisible={toggleSelectAllVisible}
              onClearSelectedAccounts={clearSelectedAccounts}
              bulkQuotaGb={bulkQuotaGb}
              setBulkQuotaGb={setBulkQuotaGb}
              bulkQuotaBusy={bulkQuotaBusy}
              busyQuotaUser={busyQuotaUser}
              onSaveDiskQuota={saveDiskQuota}
              onSaveBulkDiskQuota={saveBulkDiskQuota}
            />
          )}

          {activeSection === "validation-chains" && (
            <ValidationChainsSection
              chains={chains}
              loadingChains={loadingChains}
              chainFormBusy={chainFormBusy}
              busyChainId={busyChainId}
              chainEnabledInitial={chainEnabledInitial}
              setChainEnabledInitial={setChainEnabledInitial}
              onCreateChain={handleCreateChain}
              onDisableChain={handleDisableChain}
              onEnableChain={handleEnableChain}
              onDeleteChain={handleDeleteChain}
              onRefreshChains={loadChains}
            />
          )}

          {activeSection === "reserved-names" && (
            <ReservedNamesSection
              reservedNames={reservedNames}
              loading={loadingReservedNames}
              formBusy={reservedFormBusy}
              busyUsername={busyReservedName}
              onAdd={handleAddReservedName}
              onDelete={handleDeleteReservedName}
              onRefresh={loadReservedNames}
            />
          )}
        </div>
      </div>
    </main>
  );
}