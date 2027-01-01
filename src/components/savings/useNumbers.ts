import { useEffect, useRef, useState } from 'react';
import {
  PROCESS_FIELDS,
  PROCESS_PART,
  type ProcessNumbers,
  STEP_FIELDS,
  STEP_INPUTS,
  type SaveState,
  type SavedProcess,
  type SavedStep,
  type SavingsStep,
  type StepInput,
  allBlank,
  fieldName,
  readProcess,
  readStep,
  stepPart,
  today,
  whatIf,
} from '@/lib/savings';

export type Values = Record<string, string>;
/** What someone has typed in one part, and the last numbers in it that made sense. */
type Edit = { rev: string; values: Values; numbers: ProcessNumbers | StepInput | null };

const shown = (n: number | undefined) => (n === undefined ? '' : `${n}`);

const processValues = (saved: SavedProcess | null): Values =>
  Object.fromEntries(PROCESS_FIELDS.map((f) => [f, shown(saved?.[f])]));
const stepValues = (saved: SavedStep | null): Values => ({
  ...Object.fromEntries(STEP_FIELDS.map((f) => [today(f), shown(saved?.today[f])])),
  ...Object.fromEntries(STEP_FIELDS.map((f) => [whatIf(f), shown(saved?.whatIf?.[f])])),
  times: shown(saved?.times),
  how: saved?.how ?? 'guess',
});

type Saved = { process: SavedProcess | null; steps: SavingsStep[] };

/** The saved numbers with this person's changes on top. The changes stay when they choose another step. */
export function useNumbers({ process, steps }: Saved, state: SaveState) {
  const savedIn = (part: string) => (part === PROCESS_PART ? process : (steps.find((s) => stepPart(s.id) === part)?.saved ?? null));
  const savedValues = (part: string) =>
    part === PROCESS_PART ? processValues(process) : stepValues(savedIn(part) as SavedStep | null);

  function editOf(part: string, values: Values, before: Edit['numbers'], rev: string): Edit {
    const typed = (field: string) => values[field] ?? '';
    const { numbers, errors } = part === PROCESS_PART ? readProcess(typed) : readStep(typed);
    // Halfway through a number, the totals keep the last one that made sense.
    const isEmptied = part === PROCESS_PART && allBlank(PROCESS_FIELDS, typed) && !process;
    return { rev, values, numbers: Object.keys(errors).length > 0 && !isEmptied ? before : numbers };
  }

  // Without browser code, what was typed comes back from the server.
  const [edits, setEdits] = useState<Record<string, Edit>>(() => {
    const parts = [PROCESS_PART, ...steps.map((s) => stepPart(s.id))].filter((p) => fieldName(p, 'rev') in state.values);
    return Object.fromEntries(
      parts.map((part) => {
        const fields = Object.keys(savedValues(part));
        const values = Object.fromEntries(fields.map((f) => [f, state.values[fieldName(part, f)] ?? '']));
        const rev = state.revs[part] ?? state.values[fieldName(part, 'rev')];
        return [part, editOf(part, values, savedIn(part), rev)];
      }),
    );
  });

  const sent = useRef<Record<string, Edit>>({});
  const [answered, setAnswered] = useState(state);
  if (answered !== state) {
    setAnswered(state);
    setEdits((now) =>
      Object.fromEntries(
        Object.entries(now)
          // Saved, unless they typed more in the meantime.
          .filter(([part, edit]) => !state.saved || edit !== sent.current[part])
          .map(([part, edit]) => [part, { ...edit, rev: state.revs[part] ?? edit.rev }]),
      ),
    );
  }

  /** Typed while a save was on its way: the next save is on top of that one. */
  const revOf = (part: string) => savedIn(part)?.rev ?? '';
  const last = useRef(state.saved);
  // oxlint-disable-next-line react/exhaustive-deps -- runs every time, and stops at once unless there was a save
  useEffect(() => {
    if (state.saved === last.current) return;
    last.current = state.saved;
    const parts = Object.keys(sent.current);
    setEdits((now) =>
      Object.fromEntries(Object.entries(now).map(([p, e]) => [p, parts.includes(p) ? { ...e, rev: revOf(p) } : e])),
    );
    sent.current = {};
  });

  return {
    values: (part: string) => edits[part]?.values ?? savedValues(part),
    rev: (part: string) => edits[part]?.rev ?? revOf(part),
    edited: Object.keys(edits),
    process: (edits[PROCESS_PART] ? edits[PROCESS_PART].numbers : process) as ProcessNumbers | null,
    step: (id: string) => {
      const edit = edits[stepPart(id)];
      return (edit ? edit.numbers : (steps.find((s) => s.id === id)?.saved ?? null)) as StepInput | null;
    },
    change(part: string, field: string, value: string) {
      setEdits((now) => {
        const before = now[part] ?? { rev: revOf(part), values: savedValues(part), numbers: savedIn(part) };
        const values = { ...before.values, [field]: value };
        const saved = savedValues(part);
        if (Object.keys(values).every((f) => values[f] === saved[f])) {
          const { [part]: _, ...others } = now;
          return others;
        }
        return { ...now, [part]: editOf(part, values, before.numbers, before.rev) };
      });
    },
    undo: () => setEdits({}),
    markSent: () => (sent.current = edits),
  };
}

export type Numbers = ReturnType<typeof useNumbers>;

/** Empty, and nothing was ever saved here: nothing is wrong yet. */
export const isUntouched = (part: string, values: Values, hasSaved: boolean) =>
  part === PROCESS_PART
    ? !hasSaved && allBlank(PROCESS_FIELDS, (f) => values[f])
    : allBlank(STEP_INPUTS, (f) => values[f]);
