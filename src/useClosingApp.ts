import { useEffect, useState } from 'react';
import { DEFAULT_SHOP_CONFIG } from './defaults';
import {
  addItemPhoto,
  advanceItemVerification,
  buildHistoryEntry,
  collectReferencedPhotoIds,
  countProgress,
  createSession,
  ensureSessionForDate,
  removeItemPhoto,
  setItemNote,
  setItemState,
  syncSessionWithConfig,
} from './session';
import {
  deletePhotoBlob,
  loadConfig,
  loadHistory,
  loadPhotoBlob,
  loadSession,
  loadTheme,
  pruneOrphanedPhotoBlobs,
  saveConfig,
  saveHistory,
  savePhotoBlob,
  saveSession,
  saveTheme,
} from './storage';
import type {
  ChecklistItemConfig,
  ClosingSession,
  HistoryEntry,
  ShopConfig,
  ThemeMode,
} from './types';

export function useClosingApp() {
  const [config, setConfig] = useState<ShopConfig>(() => loadConfig());
  const [session, setSession] = useState<ClosingSession>(() =>
    ensureSessionForDate(loadSession(), loadConfig())
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  // Roll over automatically if app stays open across midnight
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        setSession((curr) => {
          const next = ensureSessionForDate(curr, config);
          if (next.id !== curr.id) {
            void pruneOrphanedPhotoBlobs(collectReferencedPhotoIds(next, history)).catch(
              () => undefined
            );
          }
          return next;
        });
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [config, history]);

  // Hydrate IndexedDB photo blobs into object URLs
  useEffect(() => {
    const neededIds = collectReferencedPhotoIds(session, history);
    let cancelled = false;

    async function loadMissing() {
      const updates: Record<string, string> = {};
      for (const pid of neededIds) {
        if (photoUrls[pid]) continue;
        try {
          const blob = await loadPhotoBlob(pid);
          if (blob && !cancelled) {
            updates[pid] = URL.createObjectURL(blob);
          }
        } catch {
          // Ignore unreadable blobs
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setPhotoUrls((prev) => ({ ...prev, ...updates }));
      }
    }
    void loadMissing();
    return () => {
      cancelled = true;
    };
  }, [session, history, photoUrls]);

  const summary = countProgress(session, config);
  const isCompleted = Boolean(session.completedAt);

  function updateConfig(updater: (prev: ShopConfig) => ShopConfig, resetItemIds?: Set<string>) {
    setConfig((prev) => {
      const next = updater(prev);
      setSession((curr) => syncSessionWithConfig(curr, next, resetItemIds));
      return next;
    });
  }

  function addItem(item: Omit<ChecklistItemConfig, 'id'>) {
    const newItem: ChecklistItemConfig = {
      ...item,
      id: `custom-${Date.now()}`,
    };
    updateConfig((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
  }

  function updateItem(itemId: string, patch: Partial<ChecklistItemConfig>) {
    const prevItem = config.items.find((i) => i.id === itemId);
    const ruleChanged =
      prevItem !== undefined &&
      ((patch.kind !== undefined && patch.kind !== prevItem.kind) ||
        (patch.switchTarget !== undefined && patch.switchTarget !== prevItem.switchTarget));

    updateConfig(
      (prev) => ({
        ...prev,
        items: prev.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
      }),
      ruleChanged ? new Set([itemId]) : undefined
    );
  }

  function deleteItem(itemId: string) {
    updateConfig((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== itemId),
    }));
  }

  function restoreDefaults() {
    updateConfig(() => DEFAULT_SHOP_CONFIG);
  }

  async function addPhoto(itemId: string, file: File) {
    const photoId = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await savePhotoBlob(photoId, file);
    const url = URL.createObjectURL(file);
    setPhotoUrls((prev) => ({ ...prev, [photoId]: url }));
    setSession((prev) => addItemPhoto(prev, itemId, photoId));
  }

  async function removePhoto(itemId: string, photoId: string) {
    setSession((prev) => removeItemPhoto(prev, itemId, photoId));
    const url = photoUrls[photoId];
    if (url) {
      URL.revokeObjectURL(url);
      setPhotoUrls((prev) => {
        const next = { ...prev };
        delete next[photoId];
        return next;
      });
    }
    await deletePhotoBlob(photoId).catch(() => undefined);
  }

  function completeClosing() {
    if (!summary.allVerified || isCompleted) return;
    const now = new Date();
    const entry = buildHistoryEntry(session, config, now);
    setSession((prev) => ({ ...prev, completedAt: now.toISOString() }));
    setHistory((prev) => [entry, ...prev]);
  }

  function startNewClosing() {
    const fresh = createSession(config);
    setSession(fresh);
    void pruneOrphanedPhotoBlobs(collectReferencedPhotoIds(fresh, history)).catch(() => undefined);
  }

  function clearHistory() {
    setHistory([]);
    void pruneOrphanedPhotoBlobs(collectReferencedPhotoIds(session, [])).catch(() => undefined);
  }

  return {
    config,
    session,
    history,
    theme,
    photoUrls,
    summary,
    isCompleted,
    toggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
    advanceItem: (item: ChecklistItemConfig) =>
      setSession((prev) => advanceItemVerification(prev, item)),
    undoItem: (itemId: string) => setSession((prev) => setItemState(prev, itemId, 'pending')),
    setNote: (itemId: string, note: string) => setSession((prev) => setItemNote(prev, itemId, note)),
    addPhoto,
    removePhoto,
    completeClosing,
    startNewClosing,
    clearHistory,
    addItem,
    updateItem,
    deleteItem,
    restoreDefaults,
  };
}
