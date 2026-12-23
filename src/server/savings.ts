import 'server-only';
import type { SavingsView } from '@/lib/savings';
import { shortDate } from '@/lib/when';
import { capabilitiesFor, roleFor } from './access';
import { nameOf } from './questions';
import type { Person, ProcessRecord } from './sample-data';

const named = <T extends { by: string; at: string }>(saved: T): T => ({
  ...saved,
  by: nameOf(saved.by),
  at: shortDate(new Date(saved.at)),
});

/** null without access to the process. Viewers aren't told whether there are any numbers. */
export function savingsView(record: ProcessRecord, person: Person): SavingsView | null {
  const role = roleFor(record, person);
  if (!role) return null;
  if (role === 'viewer') return { canSee: false };
  const { draft, savings } = record;
  const steps = draft?.steps ?? [];
  return {
    canSee: true,
    canSave: capabilitiesFor(record, person).canSaveNumbers,
    draft: draft?.number ?? null,
    process: savings?.process ? named(savings.process) : null,
    steps: steps.map(({ id, name, rowId }) => {
      const row = draft!.rows.find((r) => r.id === rowId)!;
      const saved = savings?.steps[id];
      return { id, name, who: row.name, outside: row.outside, saved: saved ? named(saved) : null };
    }),
    setAside: Object.keys(savings?.steps ?? {}).filter((id) => !steps.some((s) => s.id === id)).length,
  };
}
