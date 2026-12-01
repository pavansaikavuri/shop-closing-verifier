import { useState } from 'react';
import { CalendarCheck2, ChevronDown, ChevronUp, Clock, Trash2 } from 'lucide-react';
import type { HistoryEntry } from '../types';

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function formatTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function HistoryView({
  entries,
  onClearHistory,
  photoUrls,
}: {
  entries: HistoryEntry[];
  onClearHistory: () => void;
  photoUrls: Record<string, string>;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(entries[0]?.id ?? null);

  return (
    <div className="main-content">
      <div className="section-header">
        <h2 className="section-title">Closing History</h2>
        {entries.length > 0 && (
          <button type="button" className="btn btn-ghost" onClick={onClearHistory}>
            <Trash2 size={15} />
            Clear All
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="empty-card">
          <CalendarCheck2 size={28} />
          <p>No completed closings yet. Finish tonight&apos;s checklist to save your first log.</p>
        </div>
      ) : (
        <div className="history-list" data-testid="history-list">
          {entries.map((entry) => {
            const isExpanded = expandedId === entry.id;
            return (
              <article key={entry.id} className="item-card">
                <button
                  type="button"
                  className="history-summary-btn"
                  onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                  aria-expanded={isExpanded}
                >
                  <div>
                    <div className="item-label">{entry.dateKey}</div>
                    <div className="history-meta">
                      <span>Closed at {formatTime(entry.completedAt)}</span>
                      <span>•</span>
                      <span>
                        <Clock size={12} style={{ verticalAlign: 'middle' }} />{' '}
                        {formatDuration(entry.durationMs)}
                      </span>
                    </div>
                  </div>
                  <div className="history-right">
                    <span className="badge badge-verified">
                      {entry.verifiedCount} / {entry.totalCount} verified
                    </span>
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="history-details">
                    {entry.snapshot.map((snap) => (
                      <div key={snap.id} className="history-item-row">
                        <div className="history-item-head">
                          <span className="history-item-label">{snap.label}</span>
                          <span className="history-item-time">{formatTime(snap.updatedAt)}</span>
                        </div>
                        {snap.note && <div className="history-item-note">Note: {snap.note}</div>}
                        {snap.photoIds && snap.photoIds.length > 0 && (
                          <div className="photo-grid">
                            {snap.photoIds.map((pid) =>
                              photoUrls[pid] ? (
                                <img
                                  key={pid}
                                  src={photoUrls[pid]}
                                  alt={`Proof for ${snap.label}`}
                                  className="photo-thumb"
                                />
                              ) : null
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
