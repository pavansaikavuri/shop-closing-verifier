import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Moon, Plus, RotateCcw, Sun, Trash2 } from 'lucide-react';
import type { ChecklistItemConfig, ItemKind, ShopConfig, SwitchTarget, ThemeMode } from '../types';

export function SettingsView({
  config,
  theme,
  onToggleTheme,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onRestoreDefaults,
}: {
  config: ShopConfig;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAddItem: (item: Omit<ChecklistItemConfig, 'id'>) => void;
  onUpdateItem: (itemId: string, patch: Partial<ChecklistItemConfig>) => void;
  onDeleteItem: (itemId: string) => void;
  onRestoreDefaults: () => void;
}) {
  const [label, setLabel] = useState('');
  const [sectionId, setSectionId] = useState(config.sections[1]?.id ?? config.sections[0]?.id ?? '');
  const [kind, setKind] = useState<ItemKind>('switch');
  const [switchTarget, setSwitchTarget] = useState<SwitchTarget>('OFF');
  const [hint, setHint] = useState('');
  const [warning, setWarning] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    onAddItem({
      sectionId,
      label: trimmed,
      kind,
      switchTarget: kind === 'switch' ? switchTarget : undefined,
      hint: hint.trim() || undefined,
      warning: warning.trim() || undefined,
    });
    setLabel('');
    setHint('');
    setWarning('');
  }

  return (
    <main className="main-content">
      <div className="section-header">
        <h2 className="section-title">Settings</h2>
      </div>

      <section className="panel-box">
        <div className="item-label">Appearance</div>
        <p className="item-hint">Dark mode reduces glare when closing up outside at night.</p>
        <button type="button" className="btn btn-primary" onClick={onToggleTheme}>
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          {theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        </button>
      </section>

      <form className="panel-box" onSubmit={handleSubmit}>
        <div className="item-label">Add checklist item or switch</div>

        <label className="field">
          <span>Item label</span>
          <input
            type="text"
            className="input"
            placeholder="Back room exhaust fan"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Section</span>
            <select
              className="input"
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
            >
              {config.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Verification type</span>
            <select
              className="input"
              value={kind}
              onChange={(e) => setKind(e.target.value as ItemKind)}
            >
              <option value="switch">Switch (on or off)</option>
              <option value="lock">Two-step lock</option>
              <option value="check">Standard check</option>
            </select>
          </label>
        </div>

        {kind === 'switch' && (
          <label className="field">
            <span>Required switch state</span>
            <select
              className="input"
              value={switchTarget}
              onChange={(e) => setSwitchTarget(e.target.value as SwitchTarget)}
            >
              <option value="OFF">Turn off</option>
              <option value="ON">Keep on</option>
            </select>
          </label>
        )}

        <label className="field">
          <span>Location or hint (optional)</span>
          <input
            type="text"
            className="input"
            placeholder="Main switchboard, top right"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Warning note (optional)</span>
          <input
            type="text"
            className="input"
            placeholder="Do not turn off the fridge switch next to it"
            value={warning}
            onChange={(e) => setWarning(e.target.value)}
          />
        </label>

        <button type="submit" className="btn btn-primary">
          <Plus size={18} />
          Add checklist item
        </button>
      </form>

      <section className="section-block">
        <div className="section-header">
          <h3 className="section-title">Existing items and switches</h3>
          <span className="section-count">{config.items.length} items</span>
        </div>

        {config.sections.map((section) => {
          const items = config.items.filter((i) => i.sectionId === section.id);
          if (items.length === 0) return null;
          return (
            <div key={section.id} className="section-block">
              <p className="section-desc">{section.title}</p>
              <div className="ledger-group">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="ledger-row"
                    data-testid={`setting-item-${item.id}`}
                  >
                    <label className="field">
                      <span>Label</span>
                      <input
                        type="text"
                        className="input"
                        value={item.label}
                        onChange={(e) => onUpdateItem(item.id, { label: e.target.value })}
                      />
                    </label>

                    <div className="field-row">
                      <label className="field">
                        <span>Type</span>
                        <select
                          className="input"
                          value={item.kind}
                          onChange={(e) => {
                            const nextKind = e.target.value as ItemKind;
                            onUpdateItem(item.id, {
                              kind: nextKind,
                              switchTarget:
                                nextKind === 'switch' ? item.switchTarget ?? 'OFF' : undefined,
                            });
                          }}
                        >
                          <option value="switch">Switch</option>
                          <option value="lock">Two-step lock</option>
                          <option value="check">Check</option>
                        </select>
                      </label>

                      {item.kind === 'switch' && (
                        <label className="field">
                          <span>Target state</span>
                          <select
                            className="input"
                            value={item.switchTarget ?? 'OFF'}
                            onChange={(e) =>
                              onUpdateItem(item.id, {
                                switchTarget: e.target.value as SwitchTarget,
                              })
                            }
                          >
                            <option value="OFF">Turn off</option>
                            <option value="ON">Keep on</option>
                          </select>
                        </label>
                      )}
                    </div>

                    <div className="item-actions">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => onUpdateItem(item.id, { hidden: !item.hidden })}
                      >
                        {item.hidden ? <Eye size={16} /> : <EyeOff size={16} />}
                        {item.hidden ? 'Show' : 'Hide'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        onClick={() => onDeleteItem(item.id)}
                      >
                        <Trash2 size={16} />
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <section className="panel-box">
        <div className="item-label">Reset checklist template</div>
        <p className="item-hint">
          Restores the 16 default items (outside goods, switches, two doors, three shutters, and
          outside fridge).
        </p>
        <button type="button" className="btn btn-ghost" onClick={onRestoreDefaults}>
          <RotateCcw size={16} />
          Restore default checklist
        </button>
      </section>
    </main>
  );
}
