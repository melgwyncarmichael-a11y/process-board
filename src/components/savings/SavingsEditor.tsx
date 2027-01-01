'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import formStyles from '@/components/form/Form.module.css';
import { NotSent } from '@/components/form/NotSent';
import { problemMark, useServerForm } from '@/components/form/useServerForm';
import {
  PROCESS_PART,
  type SaveState,
  type SavingsStep,
  type SavingsView,
  fieldName,
  readProcess,
  readStep,
  savingsFor,
  stepPart,
} from '@/lib/savings';
import { saveSavings } from '@/server/savings-actions';
import { ProcessNumbers } from './ProcessNumbers';
import styles from './Savings.module.css';
import { StepNumbers } from './StepNumbers';
import { StepsTable } from './StepsTable';
import { Totals } from './Totals';
import { isUntouched, useNumbers } from './useNumbers';

type Props = {
  processId: string;
  owner: string;
  view: Extract<SavingsView, { canSee: true }>;
  chosen: SavingsStep;
};

const START: SaveState = { errors: {}, problems: [], revs: {}, values: {} };
const never = () => () => {};
const useBrowserCode = () => useSyncExternalStore(never, () => true, () => false);

export function SavingsEditor({ processId, owner, view, chosen }: Props) {
  const { canSave, steps, process: savedProcess, setAside } = view;
  const { state, sending, notSent, form } = useServerForm(saveSavings, START);
  const numbers = useNumbers(view, state);
  const isLive = useBrowserCode();
  const chosenPart = stepPart(chosen.id);
  const href = (id: string) => `/p/${processId}/savings?step=${encodeURIComponent(id)}`;

  // Next.js changes the page without moving focus.
  const last = useRef(chosen.id);
  useEffect(() => {
    if (last.current === chosen.id) return;
    last.current = chosen.id;
    document.getElementById('numbers')?.focus();
  }, [chosen.id]);

  const { process } = numbers;
  const counted = steps.flatMap(({ id }) => {
    const step = numbers.step(id);
    return step ? [{ stepId: id, ...step }] : [];
  });
  const savings = process && counted.length > 0 ? savingsFor(process, counted) : null;

  /** What is wrong in one part now. A missing number is only wrong once some of the others are there. */
  function problemsIn(part: string): Record<string, string> {
    const values = numbers.values(part);
    if (isUntouched(part, values, Boolean(savedProcess))) return {};
    const { errors } = (part === PROCESS_PART ? readProcess : readStep)((f) => values[f]);
    const hadNumbers = part === PROCESS_PART ? savedProcess : steps.find((s) => stepPart(s.id) === part)?.saved;
    return Object.fromEntries(
      Object.entries(errors).filter(([f]) => values[f].trim() !== '' || hadNumbers || fieldName(part, f) in state.errors),
    );
  }
  const problemIn = (part: string) => {
    const problems = problemsIn(part);
    return (field: string): string | undefined => problems[field];
  };
  const elsewhere = steps.filter(
    (s) => s.id !== chosen.id && numbers.edited.includes(stepPart(s.id)) && Object.keys(problemsIn(stepPart(s.id))).length > 0,
  );
  /** In a step that has left the draft, so nobody can put it right here. Good numbers for one are still saved. */
  const isStuck = (part: string) =>
    part !== PROCESS_PART && !steps.some((s) => stepPart(s.id) === part) && Object.keys(readStep((f) => numbers.values(part)[f]).errors).length > 0;
  const isEdited = numbers.edited.length > 0;
  // What was said about a save goes for good once there is nothing left to save.
  const [dealtWith, setDealtWith] = useState<SaveState>();
  if (!isEdited && state.problems.length > 0 && dealtWith !== state) setDealtWith(state);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (!sending) numbers.markSent();
    form.onSubmit(event);
  }

  const hidden = (part: string) => (
    // Only what this person changed is sent, so nobody else's numbers can be replaced by accident.
    (!isLive || numbers.edited.includes(part)) && (
      <input type="hidden" name={fieldName(part, 'rev')} value={numbers.rev(part)} />
    )
  );
  const isMissing = !savedProcess;
  const wholeProcess = (
    <ProcessNumbers
      saved={savedProcess}
      values={numbers.values(PROCESS_PART)}
      problem={problemIn(PROCESS_PART)}
      onChange={(field, value) => numbers.change(PROCESS_PART, field, value)}
    />
  );

  const body = (
    <>
      {savings ? (
        <Totals savings={savings} />
      ) : (
        <p className={styles.start}>
          {counted.length === 0
            ? 'No numbers yet. Start with the step that takes the most time.'
            : 'Put in the numbers for the whole process to see what you would save.'}
        </p>
      )}
      <ul className={styles.facts}>
        <li>
          {counted.length} of {steps.length} steps have numbers.
          {counted.length < steps.length && counted.length > 0 && ' The others are left out of the totals.'}
        </li>
        {counted.some((s) => s.how === 'guess') && <li>Some of today&apos;s numbers are best guesses.</li>}
        {setAside > 0 && (
          <li>
            {setAside === 1 ? "1 step with numbers isn't" : `${setAside} steps with numbers aren't`} in this draft. Those
            numbers are kept, but not counted.
          </li>
        )}
      </ul>
      {isMissing && wholeProcess}
      <div className={styles.columns}>
        <StepsTable
          steps={steps}
          chosen={chosen.id}
          numbers={numbers.step}
          savings={savings}
          isEdited={(id) => numbers.edited.includes(stepPart(id))}
          href={href}
        />
        <StepNumbers
          key={chosen.id}
          step={chosen}
          values={numbers.values(chosenPart)}
          problem={problemIn(chosenPart)}
          usual={numbers.values(PROCESS_PART).timesAMonth}
          onChange={(field, value) => numbers.change(chosenPart, field, value)}
        />
      </div>
      {!isMissing && wholeProcess}
      <div className={styles.bar}>
        {state.problems.length > 0 && isEdited && dealtWith !== state && (
          <div role="alert" tabIndex={-1} data-problem="">
            {state.problems.map((p) => (
              <p key={p} className={formStyles.problem}>
                {p}
              </p>
            ))}
          </div>
        )}
        {elsewhere.length > 0 && (
          <p className={formStyles.problem}>
            Check the numbers of{' '}
            {elsewhere.map((s, i) => (
              <span key={s.id}>
                {i > 0 && ', '}
                <Link href={href(s.id)} data-problem={problemMark(true)}>
                  {s.name}
                </Link>
              </span>
            ))}
            .
          </p>
        )}
        <NotSent show={notSent && isEdited} />
        <div className={formStyles.actions}>
          {canSave && (
            <button type="submit" className="btn btn-primary" aria-disabled={sending || undefined}>
              {sending ? 'Saving…' : 'Save'}
            </button>
          )}
          {isEdited && (
            <button type="button" className="btn" onClick={numbers.undo}>
              Undo my changes
            </button>
          )}
        </div>
        <p role="status" className={formStyles.hint}>
          {isEdited && (canSave ? "Your changes aren't saved yet." : 'Only you can see these changes. They go when you leave.')}
          {!isEdited && state.saved && 'Saved for everyone working on this process.'}
        </p>
        {!canSave && (
          <p className={formStyles.hint}>
            Try any change you like. {owner}, who owns this process, and contributors can save numbers.
          </p>
        )}
      </div>
    </>
  );

  if (!canSave) return <div className={styles.page}>{body}</div>;
  return (
    <form {...form} onSubmit={onSubmit} className={styles.page}>
      <input type="hidden" name="processId" value={processId} />
      {hidden(PROCESS_PART)}
      {hidden(chosenPart)}
      {numbers.edited
        .filter((part) => part !== PROCESS_PART && part !== chosenPart && !isStuck(part))
        .flatMap((part) => [
          <input key={part} type="hidden" name={fieldName(part, 'rev')} value={numbers.rev(part)} />,
          ...Object.entries(numbers.values(part)).map(([field, value]) => (
            <input key={`${part} ${field}`} type="hidden" name={fieldName(part, field)} value={value} />
          )),
        ])}
      {body}
    </form>
  );
}
