import 'server-only';
import { cookies } from 'next/headers';
import { PROCESSES, type ProcessRecord } from './sample-data';

/**
 * Each browser gets its own copy of the sample data the first time it changes something,
 * kept in memory until the server restarts. The real backend replaces this file.
 */
export const STORE_COOKIE = 'demo_store';
export const MAX_STORES = 200;

type Store = { records: ProcessRecord[]; attempts: Map<string, string> };

// On globalThis because Next.js can load this file more than once in one server.
const shared = globalThis as typeof globalThis & { processBoardStores?: Map<string, Store> };
const stores = (shared.processBoardStores ??= new Map());

async function currentStore(): Promise<Store | undefined> {
  return stores.get((await cookies()).get(STORE_COOKIE)?.value ?? '');
}

export async function getRecords(): Promise<ProcessRecord[]> {
  return (await currentStore())?.records ?? PROCESSES;
}

/** Only from a server action, because it may set a cookie. `attempt` identifies the form that was sent. */
export async function addRecord(record: ProcessRecord, attempt: string): Promise<void> {
  let store = await currentStore();
  if (!store) {
    // Always a fresh ID: never one the browser suggested.
    const id = crypto.randomUUID();
    store = { records: structuredClone(PROCESSES), attempts: new Map() };
    stores.set(id, store);
    if (stores.size > MAX_STORES) stores.delete(stores.keys().next().value!);
    (await cookies()).set(STORE_COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/' });
  }
  store.records.push(record);
  store.attempts.set(attempt, record.id);
}

/** The process an earlier send of the same form made, so sending it twice makes one process. */
export async function findAttempt(attempt: string): Promise<string | undefined> {
  return (await currentStore())?.attempts.get(attempt);
}
