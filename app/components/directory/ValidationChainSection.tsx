"use client";

import type { FormEvent } from "react";
import { CreateValidationChainCard } from "@/app/components/directory/CreateValidationChainCard";
import { ValidationChainsCard } from "@/app/components/directory/ValidationChainsCard";
import type { ValidationChain } from "@/app/types/directory";

type ValidationChainsSectionProps = {
  chains: ValidationChain[];
  loadingChains: boolean;
  chainFormBusy: boolean;
  busyChainId: string | null;
  chainEnabledInitial: boolean;
  setChainEnabledInitial: (value: boolean) => void;
  onCreateChain: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onDisableChain: (chain: ValidationChain) => Promise<void>;
  onEnableChain: (chain: ValidationChain) => Promise<void>;
  onDeleteChain: (chain: ValidationChain) => Promise<void>;
  onRefreshChains: () => Promise<void>;
};

export function ValidationChainsSection({
  chains,
  loadingChains,
  chainFormBusy,
  busyChainId,
  chainEnabledInitial,
  setChainEnabledInitial,
  onCreateChain,
  onDisableChain,
  onEnableChain,
  onDeleteChain,
  onRefreshChains,
}: ValidationChainsSectionProps) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
      <CreateValidationChainCard
        enabledInitial={chainEnabledInitial}
        setEnabledInitial={setChainEnabledInitial}
        busy={chainFormBusy}
        onSubmit={onCreateChain}
      />

      <div className="xl:col-span-2">
        <ValidationChainsCard
          chains={chains}
          loadingChains={loadingChains}
          busyChainId={busyChainId}
          onDisable={onDisableChain}
          onEnable={onEnableChain}
          onDelete={onDeleteChain}
          onRefresh={onRefreshChains}
        />
      </div>
    </div>
  );
}