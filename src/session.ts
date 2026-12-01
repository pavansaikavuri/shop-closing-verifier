import type {
  ChecklistItemConfig,
  ClosingSession,
  HistoryEntry,
  ItemProgress,
  ShopConfig,
  VerificationState,
} from './types';

export function getLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createSession(config: ShopConfig, now: Date = new Date()): ClosingSession {
  const items: Record<string, ItemProgress> = {};
  for (const item of config.items) {
    items[item.id] = { state: 'pending' };
  }
  return {
    id: `session-${now.getTime()}`,
    dateKey: getLocalDateKey(now),
    startedAt: now.toISOString(),
    items,
  };
}

export function syncSessionWithConfig(session: ClosingSession, config: ShopConfig): ClosingSession {
  const nextItems: Record<string, ItemProgress> = {};
  for (const item of config.items) {
    nextItems[item.id] = session.items[item.id] ?? { state: 'pending' };
  }
  return {
    ...session,
    items: nextItems,
  };
}

export function ensureSessionForDate(
  existing: ClosingSession | null,
  config: ShopConfig,
  now: Date = new Date()
): ClosingSession {
  const todayKey = getLocalDateKey(now);
  if (!existing || existing.dateKey !== todayKey) {
    return createSession(config, now);
  }
  return syncSessionWithConfig(existing, config);
}

export function getItemProgress(session: ClosingSession, itemId: string): ItemProgress {
  return session.items[itemId] ?? { state: 'pending' };
}

export function setItemState(
  session: ClosingSession,
  itemId: string,
  state: VerificationState,
  now: Date = new Date()
): ClosingSession {
  const current = getItemProgress(session, itemId);
  return {
    ...session,
    items: {
      ...session.items,
      [itemId]: {
        ...current,
        state,
        updatedAt: state === 'pending' ? undefined : now.toISOString(),
      },
    },
  };
}

export function setItemNote(session: ClosingSession, itemId: string, note: string): ClosingSession {
  const current = getItemProgress(session, itemId);
  return {
    ...session,
    items: {
      ...session.items,
      [itemId]: {
        ...current,
        note: note || undefined,
      },
    },
  };
}

export function addItemPhoto(
  session: ClosingSession,
  itemId: string,
  photoId: string
): ClosingSession {
  const current = getItemProgress(session, itemId);
  const existing = current.photoIds ?? [];
  return {
    ...session,
    items: {
      ...session.items,
      [itemId]: {
        ...current,
        photoIds: [...existing, photoId],
      },
    },
  };
}

export function removeItemPhoto(
  session: ClosingSession,
  itemId: string,
  photoId: string
): ClosingSession {
  const current = getItemProgress(session, itemId);
  const next = (current.photoIds ?? []).filter((id) => id !== photoId);
  return {
    ...session,
    items: {
      ...session.items,
      [itemId]: {
        ...current,
        photoIds: next.length > 0 ? next : undefined,
      },
    },
  };
}

export function advanceItemVerification(
  session: ClosingSession,
  item: ChecklistItemConfig,
  now: Date = new Date()
): ClosingSession {
  const current = getItemProgress(session, item.id);
  if (item.kind === 'lock') {
    if (current.state === 'pending') {
      return setItemState(session, item.id, 'locked_step1', now);
    }
    if (current.state === 'locked_step1') {
      return setItemState(session, item.id, 'verified', now);
    }
    return session;
  }
  return setItemState(session, item.id, 'verified', now);
}

export function countProgress(session: ClosingSession, config: ShopConfig): {
  verified: number;
  total: number;
  allVerified: boolean;
} {
  const total = config.items.length;
  let verified = 0;
  for (const item of config.items) {
    if (getItemProgress(session, item.id).state === 'verified') {
      verified += 1;
    }
  }
  return {
    verified,
    total,
    allVerified: total > 0 && verified === total,
  };
}

export function buildHistoryEntry(
  session: ClosingSession,
  config: ShopConfig,
  completedAt: Date = new Date()
): HistoryEntry {
  const sectionTitles = new Map(config.sections.map((s) => [s.id, s.title]));
  const startMs = new Date(session.startedAt).getTime();
  const endMs = completedAt.getTime();
  const durationMs = Math.max(0, endMs - startMs);
  const progress = countProgress(session, config);

  return {
    id: `history-${completedAt.getTime()}`,
    dateKey: session.dateKey,
    startedAt: session.startedAt,
    completedAt: completedAt.toISOString(),
    durationMs,
    totalCount: progress.total,
    verifiedCount: progress.verified,
    snapshot: config.items.map((item) => {
      const itemState = getItemProgress(session, item.id);
      return {
        id: item.id,
        sectionTitle: sectionTitles.get(item.sectionId) ?? 'Other',
        label: item.label,
        kind: item.kind,
        switchTarget: item.switchTarget,
        state: itemState.state,
        updatedAt: itemState.updatedAt,
        note: itemState.note,
        photoIds: itemState.photoIds,
      };
    }),
  };
}
