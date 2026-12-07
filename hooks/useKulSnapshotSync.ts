// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). Loads the Kutumb snapshot (encrypted same-owner cache raced against the API) and reacts to focus and account changes. The identity, stale-response and cache rules of AGENTS.md sections 5, 22, 23 and 24 are unchanged and now live in this one file. State stays in the screen and arrives as parameters; no behaviour change.

import { useCallback, type RefObject, type Dispatch, type SetStateAction } from "react";
import { captureAppIdentity, type AppIdentity } from "@/lib/appIdentity";
import { readKulSnapshotCache, writeKulSnapshotCache } from "@/lib/kulSnapshotCache";
import { fetchKulSnapshot, type KulSnapshot } from "@/lib/kul";
import { recordRouteOpen, recordRefreshFailure } from "@/lib/telemetry";
import { isFetchCancelled } from "@/lib/api";
import { useFocusEffect } from "expo-router";
import { canRetainKulSnapshot } from "@/lib/kul-contract";

export interface UseKulSnapshotSyncProps {
  identity: AppIdentity;
  snapshotRef: RefObject<KulSnapshot | null>;
  activeOwnerRef: RefObject<string | null>;
  setSnapshot: Dispatch<SetStateAction<KulSnapshot | null>>;
  setSnapshotIsStale: Dispatch<SetStateAction<boolean>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setRefreshing: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string | null>>;
  clearPrivateScreenState: () => void;
}

export function useKulSnapshotSync({
  identity,
  snapshotRef,
  activeOwnerRef,
  setSnapshot,
  setSnapshotIsStale,
  setLoading,
  setRefreshing,
  setError,
  clearPrivateScreenState,
}: UseKulSnapshotSyncProps) {
  const loadSnapshot = useCallback(async (userId: string, isPull = false) => {
    const lease = captureAppIdentity();
    if (
      lease.identity.kind !== "authenticated" ||
      lease.identity.userId !== userId
    )
      return;
    const hadSnapshot = Boolean(snapshotRef.current);
    const startedAt = Date.now();
    let displayedCache = hadSnapshot;
    if (hadSnapshot) setRefreshing(isPull);
    else setLoading(true);

    // Read a bounded, encrypted, exact-owner disk snapshot in parallel with
    // the authoritative API request. If the live request wins the race, its
    // response remains authoritative and the older cache is ignored.
    if (!hadSnapshot) {
      void readKulSnapshotCache(userId).then((cached) => {
        if (!cached || !lease.isCurrent() || snapshotRef.current) return;
        snapshotRef.current = cached.snapshot;
        setSnapshot(cached.snapshot);
        setSnapshotIsStale(true);
        setError(null);
        setLoading(false);
        displayedCache = true;
      });
    }
    try {
      const next = await fetchKulSnapshot(userId);
      if (!lease.isCurrent()) return;
      snapshotRef.current = next;
      setSnapshot(next);
      setSnapshotIsStale(false);
      setError(null);
      void writeKulSnapshotCache(next);
      recordRouteOpen({ kind: "authenticated", userId }, "kul", {
        cacheHit: displayedCache,
        stale: false,
        durationMs: Date.now() - startedAt,
      });
    } catch (loadError) {
      if (!lease.isCurrent()) return;
      const hasFallback = Boolean(snapshotRef.current);
      if (!isFetchCancelled(loadError)) {
        recordRefreshFailure({ kind: "authenticated", userId }, "kul", {
          reason: "unknown",
          hadCachedData: hasFallback,
        });
      }
      setSnapshotIsStale(hasFallback);
      setError(hasFallback
        ? "Showing saved family information. Messages and date calculations may be out of date."
        : isFetchCancelled(loadError)
          ? "The connection paused before your family circle loaded. Tap Retry when ready."
          : "We couldn’t reach your family circle. Check your connection and try again.");
    } finally {
      if (lease.isCurrent()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
    // The state setters and the ref come from the screen's own useState/useRef, so they never change identity; listing them
    // is what the lint rule asks for now that they are parameters, and it does not make loadSnapshot change between renders.
  }, [setError, setLoading, setRefreshing, setSnapshot, setSnapshotIsStale, snapshotRef]);

  useFocusEffect(
    useCallback(() => {
      if (identity.kind === "authenticated") {
        const changedOwner = activeOwnerRef.current !== identity.userId;
        if (changedOwner) {
          // Drafts and snapshots are private to the account that created them.
          clearPrivateScreenState();
          activeOwnerRef.current = identity.userId;
        }
        if (
          !canRetainKulSnapshot(snapshotRef.current?.userId, identity.userId)
        ) {
          // KUL messages and family records are private. Never leave the
          // previous account's snapshot visible while the next account loads.
          snapshotRef.current = null;
          setSnapshot(null);
          setSnapshotIsStale(false);
          setLoading(true);
          setError(null);
        }
        void loadSnapshot(identity.userId);
      } else {
        if (activeOwnerRef.current !== null) clearPrivateScreenState();
        activeOwnerRef.current = null;
        snapshotRef.current = null;
        setSnapshot(null);
        setSnapshotIsStale(false);
        setLoading(identity.kind === "loading");
        setError(null);
      }
    }, [activeOwnerRef, clearPrivateScreenState, identity, loadSnapshot, setError, setLoading, setSnapshot, setSnapshotIsStale, snapshotRef]),
  );

  return {
    loadSnapshot,
  };
}
