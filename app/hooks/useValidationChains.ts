"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  createValidationChain,
  deleteValidationChain,
  fetchValidationChains,
  setValidationChainEnabled,
} from "@/lib/client/directory/api";
import type { ValidationChain } from "@/app/types/directory";
import type { FeedbackCallbacks } from "./useDirectoryUsers";

export function useValidationChains({ onMessage, onError, onClear }: FeedbackCallbacks) {
  const [chains, setChains] = useState<ValidationChain[]>([]);
  const [loadingChains, setLoadingChains] = useState(true);
  const [chainFormBusy, setChainFormBusy] = useState(false);
  const [busyChainId, setBusyChainId] = useState<string | null>(null);
  const [chainEnabledInitial, setChainEnabledInitial] = useState(true);

  const loadChains = useCallback(async () => {
    setLoadingChains(true);
    onError("");
    try {
      const items = await fetchValidationChains();
      setChains(items);
    } catch (loadError) {
      onError(
        loadError instanceof Error ? loadError.message : "Unable to load validation chains.",
      );
    } finally {
      setLoadingChains(false);
    }
  }, [onError]);

  useEffect(() => {
    let active = true;
    void fetchValidationChains()
      .then((items) => {
        if (active) setChains(items);
      })
      .catch((loadError: unknown) => {
        if (active) {
          onError(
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
  }, [onError]);

  async function handleCreateChain(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setChainFormBusy(true);
    onClear();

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
        onError("Max usage must be greater than 0.");
        setChainFormBusy(false);
        return;
      }
      payload.max_usage = parsed;
    }

    try {
      const created = await createValidationChain(payload);
      form.reset();
      setChainEnabledInitial(true);
      onMessage(`Validation chain "${created.validation_chain}" created.`);
      await loadChains();
    } catch (createError) {
      onError(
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
    onClear();
    try {
      await setValidationChainEnabled(chain.id, false);
      onMessage(`Validation chain "${chain.validation_chain}" disabled.`);
      await loadChains();
    } catch (disableError) {
      onError(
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
    onClear();
    try {
      await setValidationChainEnabled(chain.id, true);
      onMessage(`Validation chain "${chain.validation_chain}" enabled.`);
      await loadChains();
    } catch (enableError) {
      onError(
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
    onClear();
    try {
      await deleteValidationChain(chain.id);
      onMessage(`Validation chain "${chain.validation_chain}" deleted.`);
      await loadChains();
    } catch (deleteError) {
      onError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete the validation chain.",
      );
    } finally {
      setBusyChainId(null);
    }
  }

  return {
    chains,
    loadingChains,
    chainFormBusy,
    busyChainId,
    chainEnabledInitial,
    setChainEnabledInitial,
    loadChains,
    handleCreateChain,
    handleDisableChain,
    handleEnableChain,
    handleDeleteChain,
  };
}