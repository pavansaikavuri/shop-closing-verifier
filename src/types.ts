export type ItemKind = 'check' | 'switch' | 'lock';

export type SwitchTarget = 'ON' | 'OFF';

export type VerificationState = 'pending' | 'locked_step1' | 'verified';

export type ThemeMode = 'dark' | 'light';

export interface SectionConfig {
  id: string;
  title: string;
  description: string;
}

export interface ChecklistItemConfig {
  id: string;
  sectionId: string;
  label: string;
  kind: ItemKind;
  switchTarget?: SwitchTarget;
  hint?: string;
  warning?: string;
  hidden?: boolean;
}

export interface ShopConfig {
  sections: SectionConfig[];
  items: ChecklistItemConfig[];
}

export interface ItemProgress {
  state: VerificationState;
  updatedAt?: string;
  note?: string;
  photoIds?: string[];
}

export interface ClosingSession {
  id: string;
  dateKey: string;
  startedAt: string;
  completedAt?: string;
  items: Record<string, ItemProgress>;
}

export interface HistoryItemSnapshot {
  id: string;
  sectionTitle: string;
  label: string;
  kind: ItemKind;
  switchTarget?: SwitchTarget;
  state: VerificationState;
  updatedAt?: string;
  note?: string;
  photoIds?: string[];
}

export interface HistoryEntry {
  id: string;
  dateKey: string;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  totalCount: number;
  verifiedCount: number;
  snapshot: HistoryItemSnapshot[];
}
