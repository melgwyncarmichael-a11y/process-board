'use client';

import Link from 'next/link';
import { AreaField } from '@/components/form/AreaField';
import form from '@/components/form/Form.module.css';
import { NotSent } from '@/components/form/NotSent';
import { Problem } from '@/components/form/Problem';
import { problemMark, useServerForm } from '@/components/form/useServerForm';
import { type FormState, MAX_NAME, type NewProcessOptions } from '@/lib/new-process';
import type { AccessLevel } from '@/lib/types';
import { createProcess } from '@/server/create-process';
import styles from './NewProcess.module.css';

const LEVELS: { level: AccessLevel; name: string; hint: string }[] = [
  { level: 'open', name: 'Open', hint: 'All staff can view the approved map.' },
  { level: 'team', name: 'Team', hint: 'Only the teams you choose.' },
  { level: 'restricted', name: 'Restricted', hint: 'Only people you name. Everyone else sees just the name.' },
];

type Props = {
  options: NewProcessOptions;
  attempt: string;
  /** The group to start with. */
  groupId?: string;
};

/** `attempt` identifies this form, so sending it twice makes one process. */
export function NewProcessForm({ options, attempt, groupId }: Props) {
  // An ID that isn't on the list, such as a group they can't see, is ignored.
  const from = options.groups.find((g) => g.id === groupId);
  const start: FormState = {
    values: {
      name: '',
      area: from?.area ?? '',
      level: 'team',
      teams: options.ownTeams,
      approverId: '',
      groupId: from?.id ?? '',
    },
    errors: {},
  };
  const { state, sending, notSent, form: formProps } = useServerForm(createProcess, start);
  const { values, errors } = state;

  return (
    <form {...formProps} className={form.form}>
      <input type="hidden" name="attempt" value={attempt} />

      <div className={form.field}>
        <label htmlFor="name">What is the process called?</label>
        <p id="name-hint" className={form.hint}>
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
          data-problem={problemMark(errors.name)}
        />
        <Problem id="name-problem">{errors.name}</Problem>
      </div>

      <AreaField areas={options.areas} value={values.area} error={errors.area} />

      {/* Kept while it has a problem, even if the last group has gone since. */}
      {(options.groups.length > 0 || errors.groupId) && (
        <div className={form.field}>
          <label htmlFor="group">Which group is it in?</label>
          <p id="group-hint" className={form.hint}>
            Optional. A group keeps related processes together, in the same area.
          </p>
          <select
            id="group"
            name="groupId"
            defaultValue={values.groupId}
            aria-describedby={errors.groupId ? 'group-hint group-problem' : 'group-hint'}
            aria-invalid={Boolean(errors.groupId)}
            data-problem={problemMark(errors.groupId)}
          >
            <option value="">No group</option>
            {options.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.area})
              </option>
            ))}
          </select>
          <Problem id="group-problem">{errors.groupId}</Problem>
        </div>
      )}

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
              data-problem={problemMark(errors.level && i === 0)}
            />
            <div>
              <label htmlFor={`level-${level}`}>
                <b>{name}</b> <span className={form.hint}>{hint}</span>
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
                        data-problem={problemMark(errors.teams && j === 0)}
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

      <div className={form.field}>
        <label htmlFor="approver">Who approves the finished map?</label>
        <p id="approver-hint" className={form.hint}>
          This can&apos;t be you, because no one approves their own map.
        </p>
        <select
          id="approver"
          name="approverId"
          defaultValue={values.approverId}
          aria-describedby={errors.approverId ? 'approver-hint approver-problem' : 'approver-hint'}
          aria-invalid={Boolean(errors.approverId)}
          data-problem={problemMark(errors.approverId)}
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

      <NotSent show={notSent} />
      <div className={form.actions}>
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
