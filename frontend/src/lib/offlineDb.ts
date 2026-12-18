import { openDB, type IDBPDatabase } from 'idb';

export interface OfflinePack {
  pack_id: string;
  document_id: number;
  title: string;
  subject: string;
  is_sample_demo: boolean;
  pages: Array<{ page_number: number; chapter_title: string; text: string }>;
  offline_quizzes: Array<{
    question_id: string;
    topic: string;
    subject: string;
    difficulty: number;
    question_text: string;
    options: string[];
    expected_answer: string;
    hint: string;
    source_page?: number;
  }>;
  downloaded_at: string;
}

export interface QueuedSyncEvent {
  client_event_id: string;
  event_type: 'offline_quiz' | 'offline_game' | 'offline_lesson_complete' | 'offline_flashcard_review';
  payload: Record<string, unknown>;
  created_at: string;
}

const DB_NAME = 'learnease_offline_db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getDb(): Promise<IDBPDatabase> {
  if (!hasIndexedDb()) {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('packs')) {
          db.createObjectStore('packs', { keyPath: 'pack_id' });
        }
        if (!db.objectStoreNames.contains('flashcards')) {
          db.createObjectStore('flashcards', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('syncQueue')) {
          db.createObjectStore('syncQueue', { keyPath: 'client_event_id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveOfflinePacks(
  packs: Omit<OfflinePack, 'downloaded_at'>[],
  flashcards: Array<{ id: number; topic: string; front: string; back: string; source_page?: number }>,
): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await getDb();
  const tx = db.transaction(['packs', 'flashcards', 'meta'], 'readwrite');
  const now = new Date().toISOString();
  for (const p of packs) {
    await tx.objectStore('packs').put({ ...p, downloaded_at: now });
  }
  for (const c of flashcards) {
    await tx.objectStore('flashcards').put(c);
  }
  await tx.objectStore('meta').put({ key: 'last_downloaded', value: now });
  await tx.done;
}

export async function getOfflinePacks(): Promise<OfflinePack[]> {
  if (!hasIndexedDb()) return [];
  const db = await getDb();
  return db.getAll('packs');
}

export async function getOfflineFlashcards(): Promise<
  Array<{ id: number; topic: string; front: string; back: string; source_page?: number }>
> {
  if (!hasIndexedDb()) return [];
  const db = await getDb();
  return db.getAll('flashcards');
}

export async function enqueueSyncEvent(event: Omit<QueuedSyncEvent, 'created_at'>): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await getDb();
  await db.put('syncQueue', { ...event, created_at: new Date().toISOString() });
}

export async function getQueuedSyncEvents(): Promise<QueuedSyncEvent[]> {
  if (!hasIndexedDb()) return [];
  const db = await getDb();
  return db.getAll('syncQueue');
}

export async function clearSyncedEvents(eventIds: string[]): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await getDb();
  const tx = db.transaction('syncQueue', 'readwrite');
  for (const id of eventIds) {
    await tx.store.delete(id);
  }
  await tx.done;
}

export async function setLastSyncedAt(iso: string): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await getDb();
  await db.put('meta', { key: 'last_synced', value: iso });
}

export async function getOfflineMeta(): Promise<{ lastSynced: string | null; lastDownloaded: string | null }> {
  if (!hasIndexedDb()) return { lastSynced: null, lastDownloaded: null };
  const db = await getDb();
  const synced = await db.get('meta', 'last_synced');
  const downloaded = await db.get('meta', 'last_downloaded');
  return {
    lastSynced: synced?.value ?? null,
    lastDownloaded: downloaded?.value ?? null,
  };
}
