import { useEffect, useState } from 'react';
import { ClipboardCheck, History, RotateCcw, Settings, ShieldCheck } from 'lucide-react';
import { ChecklistItemCard } from './components/ChecklistItemCard';
import { HistoryView, formatDuration, formatTime } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { DEFAULT_SHOP_CONFIG } from './defaults';
import {
  addItemPhoto,
  advanceItemVerification,
  buildHistoryEntry,
  countProgress,
  createSession,
  ensureSessionForDate,
  getItemProgress,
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

type Tab = 'checklist' | 'history' | 'settings';

export function App() {
  const [config, setConfig] = useState<ShopConfig>(() => loadConfig());
  const [session, setSession] = useState<ClosingSession>(() =>
    ensureSessionForDate(loadSession(), loadConfig())
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [activeTab, setActiveTab] = useState<Tab>('checklist');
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
        setSession((curr) => ensureSessionForDate(curr, config));
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [config]);

  // Hydrate IndexedDB photo blobs into object URLs
  useEffect(() => {
    const neededIds = new Set<string>();
    for (const itemProgress of Object.values(session.items)) {
      for (const pid of itemProgress.photoIds ?? []) neededIds.add(pid);
    }
    for (const entry of history) {
      for (const snap of entry.snapshot) {
        for (const pid of snap.photoIds ?? []) neededIds.add(pid);
      }
    }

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

  function updateConfig(updater: (prev: ShopConfig) => ShopConfig) {
    setConfig((prev) => {
      const next = updater(prev);
      setSession((curr) => syncSessionWithConfig(curr, next));
      return next;
    });
  }

  function handleAddItem(item: Omit<ChecklistItemConfig, 'id'>) {
    const newItem: ChecklistItemConfig = {
      ...item,
      id: `custom-${Date.now()}`,
    };
    updateConfig((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
  }

  function handleUpdateItem(itemId: string, patch: Partial<ChecklistItemConfig>) {
    updateConfig((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    }));
  }

  function handleDeleteItem(itemId: string) {
    updateConfig((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== itemId),
    }));
  }

  function handleRestoreDefaults() {
    updateConfig(() => DEFAULT_SHOP_CONFIG);
  }

  async function handlePhotoAdd(itemId: string, file: File) {
    const photoId = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await savePhotoBlob(photoId, file);
    const url = URL.createObjectURL(file);
    setPhotoUrls((prev) => ({ ...prev, [photoId]: url }));
    setSession((prev) => addItemPhoto(prev, itemId, photoId));
  }

  async function handlePhotoRemove(itemId: string, photoId: string) {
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

  function handleCompleteClosing() {
    if (!summary.allVerified || isCompleted) return;
    const now = new Date();
    const entry = buildHistoryEntry(session, config, now);
    setSession((prev) => ({ ...prev, completedAt: now.toISOString() }));
    setHistory((prev) => [entry, ...prev]);
  }

  function handleStartNewClosing() {
    setSession(createSession(config));
  }

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-row">
          <h1 className="app-title">Shop Closing Verifier</h1>
          <span className="date-pill">{session.dateKey}</span>
        </div>
        {activeTab === 'checklist' && (
          <>
            <div className="progress-row">
              <span data-testid="progress-summary">
                {summary.verified} / {summary.total} verified
              </span>
              <span>{Math.round((summary.verified / Math.max(1, summary.total)) * 100)}%</span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-fill"
                style={{ width: `${(summary.verified / Math.max(1, summary.total)) * 100}%` }}
              />
            </div>
          </>
        )}
      </header>

      {activeTab === 'checklist' && (
        <main className="main-content">
          {isCompleted && (
            <section className="completed-card" aria-live="polite">
              <h2>Shop Closed &amp; Verified</h2>
              <p>
                Finished at {formatTime(session.completedAt)} • Duration{' '}
                {formatDuration(
                  new Date(session.completedAt!).getTime() - new Date(session.startedAt).getTime()
                )}
              </p>
              <button type="button" className="btn btn-primary" onClick={handleStartNewClosing}>
                <RotateCcw size={18} />
                Start New Closing
              </button>
            </section>
          )}

          {config.sections.map((section) => {
            const sectionItems = config.items.filter((item) => item.sectionId === section.id);
            const sectionVerified = sectionItems.filter(
              (item) => getItemProgress(session, item.id).state === 'verified'
            ).length;

            return (
              <section key={section.id} className="section-block">
                <div className="section-header">
                  <h2 className="section-title">{section.title}</h2>
                  <span className="section-count">
                    {sectionVerified}/{sectionItems.length}
                  </span>
                </div>
                <p className="section-desc">{section.description}</p>
                {sectionItems.map((item) => (
                  <ChecklistItemCard
                    key={item.id}
                    item={item}
                    session={session}
                    disabled={isCompleted}
                    photoUrls={photoUrls}
                    onAdvance={(target) => setSession((prev) => advanceItemVerification(prev, target))}
                    onUndo={(id) => setSession((prev) => setItemState(prev, id, 'pending'))}
                    onNoteChange={(id, note) => setSession((prev) => setItemNote(prev, id, note))}
                    onPhotoAdd={(id, file) => void handlePhotoAdd(id, file)}
                    onPhotoRemove={(id, pid) => void handlePhotoRemove(id, pid)}
                  />
                ))}
              </section>
            );
          })}

          {!isCompleted && (
            <button
              type="button"
              className="btn btn-complete"
              disabled={!summary.allVerified}
              onClick={handleCompleteClosing}
            >
              <ShieldCheck size={20} />
              Complete Closing
            </button>
          )}
        </main>
      )}

      {activeTab === 'history' && (
        <HistoryView
          entries={history}
          photoUrls={photoUrls}
          onClearHistory={() => setHistory([])}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsView
          config={config}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onAddItem={handleAddItem}
          onUpdateItem={handleUpdateItem}
          onDeleteItem={handleDeleteItem}
          onRestoreDefaults={handleRestoreDefaults}
        />
      )}

      <nav className="bottom-nav" aria-label="Main navigation">
        <button
          type="button"
          className={`nav-btn ${activeTab === 'checklist' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('checklist')}
        >
          <ClipboardCheck size={20} />
          Checklist
        </button>
        <button
          type="button"
          className={`nav-btn ${activeTab === 'history' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={20} />
          History
        </button>
        <button
          type="button"
          className={`nav-btn ${activeTab === 'settings' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={20} />
          Settings
        </button>
      </nav>
    </div>
  );
}
