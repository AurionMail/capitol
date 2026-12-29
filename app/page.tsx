"use client";

import { useCallback, useMemo, useState } from "react";
import { DashboardHeader } from "@/app/components/directory/DashboardHeader";
import { DashboardSidebar } from "@/app/components/directory/DashboardSideBar";
import { ReservedNamesSection } from "@/app/components/directory/ReservedNamesSection";
import { UsersCard } from "@/app/components/directory/UsersCard";
import { ValidationChainsSection } from "@/app/components/directory/ValidationChainSection";
import { useDirectoryUsers } from "@/app/hooks/useDirectoryUsers";
import { useReservedNames } from "@/app/hooks/useReservedNames";
import { useValidationChains } from "@/app/hooks/useValidationChains";
import type { DashboardSection } from "@/app/types/directory";

const COLLAPSED_COUNT = 5;

export default function Home() {
  const [activeSection, setActiveSection] = useState<DashboardSection>("users");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const clearFeedback = useCallback(() => {
    setError("");
    setMessage("");
  }, []);

  const feedback = useMemo(
    () => ({
      onMessage: (msg: string) => {
        setError("");
        setMessage(msg);
      },
      onError: setError,
      onClear: clearFeedback,
    }),
    [clearFeedback],
  );

  const directory = useDirectoryUsers(feedback);
  const validationChains = useValidationChains(feedback);
  const reservedNamesHook = useReservedNames(feedback);

  return (
    <main className="mx-auto min-h-screen max-w-7xl bg-bg px-4 pb-6 text-foreground sm:px-6 sm:pb-8 lg:px-12 lg:pb-9">
      <DashboardHeader error={error} message={message} onClearFeedback={clearFeedback} />

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <DashboardSidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          usersCount={directory.users.length}
          chainsCount={validationChains.chains.length}
          reservedNamesCount={reservedNamesHook.reservedNames.length}
          loadingUsers={directory.loadingUsers}
          loadingChains={validationChains.loadingChains}
          loadingReservedNames={reservedNamesHook.loadingReservedNames}
        />

        <div className="min-w-0">
          {activeSection === "users" && (
            <UsersCard
              users={directory.users}
              displayedUsers={directory.displayedUsers}
              visibleUsersCount={directory.visibleUsers.length}
              hiddenCount={directory.hiddenCount}
              collapsedCount={COLLAPSED_COUNT}
              roles={directory.roles}
              drafts={directory.drafts}
              setDrafts={directory.setDrafts}
              loadingUsers={directory.loadingUsers}
              busyUser={directory.busyUser}
              copyingUser={directory.copyingUser}
              filtersActive={directory.filtersActive}
              search={directory.search}
              setSearch={directory.setSearch}
              sortKey={directory.sortKey}
              setSortKey={directory.setSortKey}
              ldapFilter={directory.ldapFilter}
              setLdapFilter={directory.setLdapFilter}
              stalwartFilter={directory.stalwartFilter}
              setStalwartFilter={directory.setStalwartFilter}
              cryptpadFilter={directory.cryptpadFilter}
              setCryptpadFilter={directory.setCryptpadFilter}
              roleFilter={directory.roleFilter}
              setRoleFilter={directory.setRoleFilter}
              expanded={directory.expanded}
              setExpanded={directory.setExpanded}
              onSaveRole={directory.saveRole}
              onCopyCryptPadKey={directory.copyCryptPadKey}
              onRefresh={directory.loadUsers}
              quotaDrafts={directory.quotaDrafts}
              setQuotaDrafts={directory.setQuotaDrafts}
              selectedAccountIds={directory.selectedAccountIds}
              onToggleSelectAccount={directory.toggleSelectAccount}
              onToggleSelectAllVisible={directory.toggleSelectAllVisible}
              onClearSelectedAccounts={directory.clearSelectedAccounts}
              bulkQuotaGb={directory.bulkQuotaGb}
              setBulkQuotaGb={directory.setBulkQuotaGb}
              bulkQuotaBusy={directory.bulkQuotaBusy}
              busyQuotaUser={directory.busyQuotaUser}
              onSaveDiskQuota={directory.saveDiskQuota}
              onSaveBulkDiskQuota={directory.saveBulkDiskQuota}
            />
          )}

          {activeSection === "validation-chains" && (
            <ValidationChainsSection
              chains={validationChains.chains}
              loadingChains={validationChains.loadingChains}
              chainFormBusy={validationChains.chainFormBusy}
              busyChainId={validationChains.busyChainId}
              chainEnabledInitial={validationChains.chainEnabledInitial}
              setChainEnabledInitial={validationChains.setChainEnabledInitial}
              onCreateChain={validationChains.handleCreateChain}
              onDisableChain={validationChains.handleDisableChain}
              onEnableChain={validationChains.handleEnableChain}
              onDeleteChain={validationChains.handleDeleteChain}
              onRefreshChains={validationChains.loadChains}
            />
          )}

          {activeSection === "reserved-names" && (
            <ReservedNamesSection
              reservedNames={reservedNamesHook.reservedNames}
              loading={reservedNamesHook.loadingReservedNames}
              formBusy={reservedNamesHook.reservedFormBusy}
              busyUsername={reservedNamesHook.busyReservedName}
              onAdd={reservedNamesHook.handleAddReservedName}
              onDelete={reservedNamesHook.handleDeleteReservedName}
              onRefresh={reservedNamesHook.loadReservedNames}
            />
          )}
        </div>
      </div>
    </main>
  );
}