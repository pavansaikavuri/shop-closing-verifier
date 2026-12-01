import { useState, type ChangeEvent } from 'react';
import { Camera, CheckCircle2, Lock, MessageSquarePlus, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { getItemProgress } from '../session';
import type { ChecklistItemConfig, ClosingSession } from '../types';

export function ChecklistItemCard({
  item,
  session,
  disabled,
  photoUrls,
  onAdvance,
  onUndo,
  onNoteChange,
  onPhotoAdd,
  onPhotoRemove,
}: {
  item: ChecklistItemConfig;
  session: ClosingSession;
  disabled: boolean;
  photoUrls: Record<string, string>;
  onAdvance: (item: ChecklistItemConfig) => void;
  onUndo: (itemId: string) => void;
  onNoteChange: (itemId: string, note: string) => void;
  onPhotoAdd: (itemId: string, file: File) => void;
  onPhotoRemove: (itemId: string, photoId: string) => void;
}) {
  const progress = getItemProgress(session, item.id);
  const hasExtras = Boolean(progress.note || (progress.photoIds && progress.photoIds.length > 0));
  const [extrasOpen, setExtrasOpen] = useState(false);

  const isStep1 = progress.state === 'locked_step1';
  const isVerified = progress.state === 'verified';

  const cardClass = [
    'item-card',
    isStep1 ? 'is-step1' : '',
    isVerified ? 'is-verified' : '',
  ]
    .filter(Boolean)
    .join(' ');

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      onPhotoAdd(item.id, file);
      e.target.value = '';
    }
  }

  return (
    <article className={cardClass} data-testid={`item-${item.id}`}>
      <div className="item-top">
        <div>
          <div className="item-label">{item.label}</div>
          <div className="item-badges">
            {item.kind === 'switch' && item.switchTarget === 'ON' && (
              <span className="badge badge-on">MUST BE ON</span>
            )}
            {item.kind === 'switch' && item.switchTarget === 'OFF' && (
              <span className="badge badge-off">MUST BE OFF</span>
            )}
            {item.kind === 'lock' && !isStep1 && !isVerified && (
              <span className="badge badge-lock">2-Step Lock</span>
            )}
            {isStep1 && <span className="badge badge-step1">Pull-Test Required</span>}
            {isVerified && <span className="badge badge-verified">Verified</span>}
          </div>
        </div>

        {!disabled && (
          <button
            type="button"
            className="btn btn-icon-pill"
            onClick={() => setExtrasOpen((v) => !v)}
            aria-expanded={extrasOpen}
            aria-label="Note / Photo"
          >
            <MessageSquarePlus size={15} />
            <span>Note / Photo</span>
          </button>
        )}
      </div>

      {item.warning && <p className="item-warning">{item.warning}</p>}
      {item.hint && <p className="item-hint">{item.hint}</p>}

      {!extrasOpen && progress.note && (
        <p className="history-item-note">Note: {progress.note}</p>
      )}

      {!extrasOpen && progress.photoIds && progress.photoIds.length > 0 && (
        <div className="photo-grid">
          {progress.photoIds.map((pid) =>
            photoUrls[pid] ? (
              <img
                key={pid}
                src={photoUrls[pid]}
                alt={`Proof for ${item.label}`}
                className="photo-thumb"
              />
            ) : null
          )}
        </div>
      )}

      {(extrasOpen || (disabled && hasExtras)) && !disabled && (
        <div className="extras-panel">
          <input
            type="text"
            className="input"
            placeholder="Add optional note (e.g., padlock stiff)..."
            value={progress.note ?? ''}
            onChange={(e) => onNoteChange(item.id, e.target.value)}
          />
          <div className="extras-row">
            <label className="btn btn-ghost file-btn">
              <Camera size={16} />
              <span>Attach / Snap Photo</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only-input"
                onChange={handleFileChange}
              />
            </label>
          </div>
          {progress.photoIds && progress.photoIds.length > 0 && (
            <div className="photo-grid">
              {progress.photoIds.map((pid) => (
                <div key={pid} className="photo-wrap">
                  {photoUrls[pid] ? (
                    <img
                      src={photoUrls[pid]}
                      alt={`Proof for ${item.label}`}
                      className="photo-thumb"
                    />
                  ) : null}
                  <button
                    type="button"
                    className="photo-remove-btn"
                    aria-label="Remove photo"
                    onClick={() => onPhotoRemove(item.id, pid)}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="item-actions">
        {!isVerified && item.kind !== 'lock' && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={disabled}
            onClick={() => onAdvance(item)}
          >
            <CheckCircle2 size={18} />
            {item.kind === 'switch'
              ? `Verify ${item.switchTarget === 'ON' ? 'Stayed ON' : 'Switched OFF'}`
              : 'Verify Done'}
          </button>
        )}

        {item.kind === 'lock' && progress.state === 'pending' && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={disabled}
            onClick={() => onAdvance(item)}
          >
            <Lock size={18} />
            Step 1: Mark Locked
          </button>
        )}

        {item.kind === 'lock' && isStep1 && (
          <button
            type="button"
            className="btn btn-step2"
            disabled={disabled}
            onClick={() => onAdvance(item)}
          >
            <ShieldCheck size={18} />
            Step 2: Pull-Test Verified
          </button>
        )}

        {isVerified && (
          <button type="button" className="btn btn-verified" disabled>
            <CheckCircle2 size={18} />
            Verified
          </button>
        )}

        {!disabled && (isStep1 || isVerified) && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onUndo(item.id)}
            aria-label={`Reset ${item.label}`}
          >
            <RotateCcw size={16} />
            Undo
          </button>
        )}
      </div>
    </article>
  );
}
