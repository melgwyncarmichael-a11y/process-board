'use client';

import Link from 'next/link';
import { type FormEvent, type ReactNode, startTransition, useActionState, useEffect, useRef } from 'react';
import { type FormState, MAX_NAME, type NewProcessOptions } from '@/lib/new-process';
import type { AccessLevel } from '@/lib/types';
import { createProcess } from '@/server/create-process';
import styles from './NewProcess.module.css';

const LEVELS: { level: AccessLevel; name: string; hint: string }[] = [
  { level: 'open', name: 'Open', hint: 'All staff can view the approved map.' },
  { level: 'team', name: 'Team', hint: 'Only the teams you choose.' },
  { level: 'restricted', name: 'Restricted', hint: 'Only people you name. Everyone else sees just the name.' },
];

const Problem = ({ id, children }: { id: string; children?: ReactNode }) =>
  children ? (
    <p id={id} className={styles.problem}>
      {children}
    </p>
  ) : null;

/** `attempt` identifies this form, so sending it twice makes one process. */
export function NewProcessForm({ options, attempt }: { options: NewProcessOptions; attempt: string }) {
  const start: FormState = {
    values: { name: '', area: '', level: 'team', teams: options.ownTeams, approverId: '' },
    errors: {},
  };
  const [{ values, errors }, send, sending] = useActionState(createProcess, start);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[data-problem]')?.focus();
  }, [errors]);

  // Without browser code the form posts by itself. With it, sending this way keeps what was typed.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => send(data));
  }

  const problem = (has: unknown) => (has ? '' : undefined);

  return (
    <form ref={form} action={send} onSubmit={submit} className={styles.form} noValidate>
      <input type="hidden" name="attempt" value={attempt} />

      <div className={styles.field}>
        <label htmlFor="name">What is the process called?</label>
        <p id="name-hint" className={styles.hint}>
          Everyone at your company can see this name, even if the process is restricted. Keep private details out of it.
        </p>
        <input
          id="name"
          name="name"
          type="text"
          maxLength={MAX_NAME}
          autoComplete="off"
          defaultValue={values.name}
          aria-describedby={errors.name ? 'name-hint name-problem' : 'name-hint'}
          aria-invalid={Boolean(errors.name)}
          data-problem={problem(errors.name)}
        />
        <Problem id="name-problem">{errors.name}</Problem>
      </div>

      <div className={styles.field}>
        <label htmlFor="area">Which process area is it in?</label>
        <select
          id="area"
          name="area"
          defaultValue={values.area}
          aria-describedby={errors.area && 'area-problem'}
          aria-invalid={Boolean(errors.area)}
          data-problem={problem(errors.area)}
        >
          <option value="">Choose an area</option>
          {options.areas.map((area) => (
            <option key={area}>{area}</option>
          ))}
        </select>
        <Problem id="area-problem">{errors.area}</Problem>
      </div>

      <fieldset className={styles.levels} aria-describedby={errors.level && 'level-problem'}>
        <legend>Who can see it?</legend>
        {LEVELS.map(({ level, name, hint }, i) => (
          <div key={level} className={styles.level}>
            <input
              id={`level-${level}`}
              type="radio"
              name="level"
              value={level}
              defaultChecked={values.level === level}
              data-problem={problem(errors.level && i === 0)}
            />
            <div>
              <label htmlFor={`level-${level}`}>
                <b>{name}</b> <span className={styles.hint}>{hint}</span>
              </label>
              {level === 'team' && (
                // Shown by the stylesheet only while Team is chosen, so it works without browser code.
                <fieldset className={styles.teams} aria-describedby={errors.teams && 'teams-problem'}>
                  <legend className="visually-hidden">Teams</legend>
                  {options.teams.map((team, j) => (
                    <label key={team}>
                      <input
                        type="checkbox"
                        name="teams"
                        value={team}
                        defaultChecked={values.teams.includes(team)}
                        data-problem={problem(errors.teams && j === 0)}
                      />
                      {team}
                    </label>
                  ))}
                  <Problem id="teams-problem">{errors.teams}</Problem>
                </fieldset>
              )}
            </div>
          </div>
        ))}
        <Problem id="level-problem">{errors.level}</Problem>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor="approver">Who approves the finished map?</label>
        <p id="approver-hint" className={styles.hint}>
          This can&apos;t be you, because no one approves their own map.
        </p>
        <select
          id="approver"
          name="approverId"
          defaultValue={values.approverId}
          aria-describedby={errors.approverId ? 'approver-hint approver-problem' : 'approver-hint'}
          aria-invalid={Boolean(errors.approverId)}
          data-problem={problem(errors.approverId)}
        >
          <option value="">Choose later</option>
          {options.approvers.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <Problem id="approver-problem">{errors.approverId}</Problem>
      </div>

      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" aria-disabled={sending}>
          {sending ? 'Creating…' : 'Create and add sources'}
        </button>
        <Link href="/processes" className="btn">
          Cancel
        </Link>
      </div>
    </form>
  );
}
