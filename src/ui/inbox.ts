import type { AppData, InboxItem } from '../domain/types';

export const openInbox = (d: AppData): InboxItem[] =>
  Object.values(d.inbox).filter((n) => !n.deleted && !n.boardNote).sort((a, b) => b.createdAt - a.createdAt);

export const boardNotes = (d: AppData): InboxItem[] =>
  Object.values(d.inbox).filter((n) => !n.deleted && n.boardNote).sort((a, b) => b.createdAt - a.createdAt);

export const openInboxCount = (d: AppData) => openInbox(d).length;
