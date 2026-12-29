"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  addReservedName,
  deleteReservedName,
  fetchReservedNames,
} from "@/lib/client/directory/api";
import type { FeedbackCallbacks } from "./useDirectoryUsers";

export function useReservedNames({ onMessage, onError, onClear }: FeedbackCallbacks) {
  const [reservedNames, setReservedNames] = useState<string[]>([]);
  const [loadingReservedNames, setLoadingReservedNames] = useState(true);
  const [reservedFormBusy, setReservedFormBusy] = useState(false);
  const [busyReservedName, setBusyReservedName] = useState<string | null>(null);

  const loadReservedNames = useCallback(async () => {
    setLoadingReservedNames(true);
    onError("");
    try {
      const items = await fetchReservedNames();
      setReservedNames(items);
    } catch (loadError) {
      onError(loadError instanceof Error ? loadError.message : "Unable to load reserved names.");
    } finally {
      setLoadingReservedNames(false);
    }
  }, [onError]);

  useEffect(() => {
    let active = true;
    void fetchReservedNames()
      .then((items) => {
        if (active) setReservedNames(items);
      })
      .catch((loadError: unknown) => {
        if (active) {
          onError(loadError instanceof Error ? loadError.message : "Unable to load reserved names.");
        }
      })
      .finally(() => {
        if (active) setLoadingReservedNames(false);
      });

    return () => {
      active = false;
    };
  }, [onError]);

  async function handleAddReservedName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const username = String(new FormData(form).get("username") ?? "").trim();

    setReservedFormBusy(true);
    onClear();
    try {
      const items = await addReservedName(username);
      setReservedNames(items);
      form.reset();
      onMessage(`Reserved username "${username.toLowerCase()}" added.`);
    } catch (addError) {
      onError(addError instanceof Error ? addError.message : "Unable to add reserved username.");
    } finally {
      setReservedFormBusy(false);
    }
  }

  async function handleDeleteReservedName(username: string) {
    setBusyReservedName(username);
    onClear();
    try {
      const items = await deleteReservedName(username);
      setReservedNames(items);
      onMessage(`Reserved username "${username}" removed.`);
    } catch (delError) {
      onError(delError instanceof Error ? delError.message : "Unable to remove reserved username.");
    } finally {
      setBusyReservedName(null);
    }
  }

  return {
    reservedNames,
    loadingReservedNames,
    reservedFormBusy,
    busyReservedName,
    loadReservedNames,
    handleAddReservedName,
    handleDeleteReservedName,
  };
}