import 'server-only';
import { cookies } from 'next/headers';
import { settle } from './drafting';
import { ACTIVITY, type ActivityRecord, GROUPS, type GroupRecord, PROCESSES, type ProcessRecord } from './sample-data';

/**
 * Each browser gets its own copy of the sample data the first time it changes something,
 * kept in memory until the server restarts. The real backend replaces this file.
 */
export const STORE_COOKIE = 'demo_store';
export const MAX_STORES = 200;

export type Data = {
  records: ProcessRecord[];
  groups: GroupRecord[];
  /** Newest first. */
  activity: ActivityRecord[];
  /** What each sent form made, so sending the same form twice makes one thing. */
  attempts: Map<string, string>;
};

// On globalThis because Next.js can load this file more than once in one server.
const shared = globalThis as typeof globalThis & { processBoardStores?: Map<string, Data> };
const stores = (shared.processBoardStores ??= new Map());

const sample = (): Data => ({ records: PROCESSES, groups: GROUPS, activity: ACTIVITY, attempts: new Map() });

async function currentStore(): Promise<Data | undefined> {
  const store = stores.get((await cookies()).get(STORE_COOKIE)?.value ?? '');
  if (store) settle(store);
  return store;
}

/** Any draft that has finished is in place. Read only. Use `changeData` to change anything. */
export async function getData(): Promise<Data> {
  return (await currentStore()) ?? sample();
}

/**
 * Only from a server action, because it may set a cookie. Nothing else can happen while `change` runs,
 * so a check that decides whether to change something belongs inside it.
 */
export async function changeData<T>(change: (data: Data) => T): Promise<T> {
  let store = await currentStore();
  if (!store) {
    // Always a fresh ID: never one the browser suggested.
    const id = crypto.randomUUID();
    store = structuredClone(sample());
    stores.set(id, store);
    if (stores.size > MAX_STORES) stores.delete(stores.keys().next().value!);
    (await cookies()).set(STORE_COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/' });
  }
  return change(store);
}
