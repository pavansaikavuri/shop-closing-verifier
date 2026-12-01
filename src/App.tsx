import { useState } from 'react';
import { ClipboardCheck, History, RotateCcw, Settings, ShieldCheck } from 'lucide-react';
import { ChecklistItemCard } from './components/ChecklistItemCard';
import { HistoryView, formatDuration, formatTime } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { getActiveItems, getItemProgress } from './session';
import { useClosingApp } from './useClosingApp';

type Tab = 'checklist' | 'history' | 'settings';

export function App() {
  const app = useClosingApp();
  const [activeTab, setActiveTab] = useState<Tab>('checklist');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const activeItems = getActiveItems(app.config);
  const remaining = Math.max(0, app.summary.total - app.summary.verified);

  function handleConfirmNewClosing() {
    app.startNewClosing();
    setConfirmResetOpen(false);
  }

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-row">
          <h1 className="app-title">Shop closing check</h1>
          <span className="date-pill">{app.session.dateKey}</span>
        </div>
        {activeTab === 'checklist' && (
          <>
            <div className="progress-row">
              <span className="progress-strong" data-testid="progress-summary">
                {app.summary.verified} of {app.summary.total} verified
              </span>
              <span>
                {app.isCompleted
                  ? 'Closed for the night'
                  : remaining === 0
                    ? 'Ready to close'
                    : `${remaining} left`}
              </span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-fill"
                style={{ width: `${(app.summary.verified / Math.max(1, app.summary.total)) * 100}%` }}
              />
            </div>
          </>
        )}
      </header>

      {activeTab === 'checklist' && (
        <main className="main-content">
          {app.isCompleted && (
            <section className="completed-card" aria-live="polite">
              <h2>Shop closed and verified</h2>
              <p>
                Finished at {formatTime(app.session.completedAt)}, took{' '}
                {formatDuration(
                  new Date(app.session.completedAt!).getTime() -
                    new Date(app.session.startedAt).getTime()
                )}
                .
              </p>
              <button type="button" className="btn btn-primary" onClick={handleConfirmNewClosing}>
                <RotateCcw size={18} />
                Start new closing
              </button>
            </section>
          )}

          {app.config.sections.map((section) => {
            const sectionItems = activeItems.filter((item) => item.sectionId === section.id);
            if (sectionItems.length === 0) return null;
            const sectionVerified = sectionItems.filter(
              (item) => getItemProgress(app.session, item.id).state === 'verified'
            ).length;

            return (
              <section key={section.id} className="section-block">
                <div className="section-header">
                  <h2 className="section-title">{section.title}</h2>
                  <span className="section-count">
                    {sectionVerified} of {sectionItems.length}
                  </span>
                </div>
                <p className="section-desc">{section.description}</p>
                <div className="ledger-group">
                  {sectionItems.map((item) => (
                    <ChecklistItemCard
                      key={item.id}
                      item={item}
                      session={app.session}
                      disabled={app.isCompleted}
                      photoUrls={app.photoUrls}
                      onAdvance={app.advanceItem}
                      onUndo={app.undoItem}
                      onNoteChange={app.setNote}
                      onPhotoAdd={(id, file) => void app.addPhoto(id, file)}
                      onPhotoRemove={(id, pid) => void app.removePhoto(id, pid)}
                    />
                  ))}
                </div>
              </section>
            );
          })}

          {!app.isCompleted && (
            <div className="footer-actions">
              <button
                type="button"
                className="btn btn-complete"
                disabled={!app.summary.allVerified}
                onClick={app.completeClosing}
              >
                <ShieldCheck size={20} />
                Complete closing
              </button>

              {app.summary.verified > 0 && !confirmResetOpen && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setConfirmResetOpen(true)}
                >
                  <RotateCcw size={16} />
                  Start new closing
                </button>
              )}

              {confirmResetOpen && (
                <div className="confirm-box" role="alert">
                  <span>Reset tonight&apos;s {app.summary.verified} verified checks?</span>
                  <div className="item-actions">
                    <button
                      type="button"
                      className="btn btn-danger-ghost"
                      onClick={handleConfirmNewClosing}
                    >
                      Confirm reset
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setConfirmResetOpen(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {activeTab === 'history' && (
        <HistoryView
          entries={app.history}
          photoUrls={app.photoUrls}
          onClearHistory={app.clearHistory}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsView
          config={app.config}
          theme={app.theme}
          onToggleTheme={app.toggleTheme}
          onAddItem={app.addItem}
          onUpdateItem={app.updateItem}
          onDeleteItem={app.deleteItem}
          onRestoreDefaults={app.restoreDefaults}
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
