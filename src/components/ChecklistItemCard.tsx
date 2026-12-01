import { useState, type ChangeEvent } from 'react';
import { Camera, CheckCircle2, Lock, MessageSquarePlus, RotateCcw, ShieldCheck } from 'lucide-react';
import { getItemProgress } from '../session';
import type { ChecklistItemConfig, ClosingSession, VerificationState } from '../types';
import { PhotoGallery } from './PhotoGallery';

function getPrimaryAction(
  item: ChecklistItemConfig,
  state: VerificationState
): { label: string; className: string; icon: 'check' | 'lock' | 'shield' } | null {
  if (state === 'verified') return null;
  if (item.kind === 'lock') {
    return state === 'locked_step1'
      ? { label: 'Confirm tug-test', className: 'btn btn-step2', icon: 'shield' }
      : { label: 'Mark locked', className: 'btn btn-primary', icon: 'lock' };
  }
  const label =
    item.kind === 'switch'
      ? item.switchTarget === 'ON'
        ? 'Confirm on'
        : 'Confirm off'
      : 'Verify done';
  return { label, className: 'btn btn-primary', icon: 'check' };
}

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
  const [isNotesOpen, setIsNotesOpen] = useState(false);

  const isStep1 = progress.state === 'locked_step1';
  const isVerified = progress.state === 'verified';
  const isMustBeOn = item.kind === 'switch' && item.switchTarget === 'ON';
  const primaryAction = getPrimaryAction(item, progress.state);

  const rowClass = [
    'ledger-row',
    isMustBeOn && !isVerified ? 'is-must-on' : '',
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
    <article className={rowClass} data-testid={`item-${item.id}`}>
      <div className="item-top">
        <div>
          <div className="item-label">{item.label}</div>
          <div className="item-badges">
            {isMustBeOn && <span className="badge badge-on">Keep on</span>}
            {item.kind === 'switch' && item.switchTarget === 'OFF' && (
              <span className="badge badge-off">Turn off</span>
            )}
            {item.kind === 'lock' && progress.state === 'pending' && (
              <span className="badge badge-lock">Two-step lock</span>
            )}
            {isStep1 && <span className="badge badge-step1">Tug-test next</span>}
            {isVerified && <span className="badge badge-verified">Verified</span>}
          </div>
        </div>

        {!disabled && (
          <button
            type="button"
            className="btn btn-icon-pill"
            onClick={() => setIsNotesOpen((v) => !v)}
            aria-expanded={isNotesOpen}
            aria-label="Note or photo"
          >
            <MessageSquarePlus size={15} />
            <span>Note</span>
          </button>
        )}
      </div>

      {item.warning && <p className="item-warning">{item.warning}</p>}
      {item.hint && <p className="item-hint">{item.hint}</p>}

      {!isNotesOpen && progress.note && <p className="history-item-note">Note: {progress.note}</p>}

      {!isNotesOpen && (
        <PhotoGallery photoIds={progress.photoIds} photoUrls={photoUrls} itemLabel={item.label} />
      )}

      {isNotesOpen && !disabled && (
        <div className="extras-panel">
          <input
            type="text"
            className="input"
            placeholder="Add a note (for example, padlock is stiff)"
            value={progress.note ?? ''}
            onChange={(e) => onNoteChange(item.id, e.target.value)}
          />
          <div className="extras-row">
            <label className="btn btn-ghost file-btn">
              <Camera size={16} />
              <span>Attach or snap photo</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only-input"
                onChange={handleFileChange}
              />
            </label>
          </div>
          <PhotoGallery
            photoIds={progress.photoIds}
            photoUrls={photoUrls}
            itemLabel={item.label}
            onRemove={(pid) => onPhotoRemove(item.id, pid)}
          />
        </div>
      )}

      {(primaryAction || (!disabled && isStep1) || isVerified) && (
        <div className="item-actions">
          {primaryAction && (
            <button
              type="button"
              className={primaryAction.className}
              disabled={disabled}
              onClick={() => onAdvance(item)}
            >
              {primaryAction.icon === 'lock' && <Lock size={18} />}
              {primaryAction.icon === 'shield' && <ShieldCheck size={18} />}
              {primaryAction.icon === 'check' && <CheckCircle2 size={18} />}
              {primaryAction.label}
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
      )}
    </article>
  );
}
