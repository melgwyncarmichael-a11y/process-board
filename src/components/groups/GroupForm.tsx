'use client';

import Link from 'next/link';
import { AreaField } from '@/components/form/AreaField';
import form from '@/components/form/Form.module.css';
import { NotSent } from '@/components/form/NotSent';
import { Problem } from '@/components/form/Problem';
import { problemMark, useServerForm } from '@/components/form/useServerForm';
import type { GroupState } from '@/lib/groups';
import { MAX_NAME } from '@/lib/new-process';

type Props = {
  action: (previous: GroupState, form: FormData) => Promise<GroupState>;
  start: GroupState['values'];
  hidden: Record<string, string>;
  /** Leave out when the area can't change. */
  areas?: string[];
  submit: string;
  cancel: string;
};

export function GroupForm({ action, start, hidden, areas, submit, cancel }: Props) {
  const { state, sending, notSent, form: formProps } = useServerForm(action, { values: start, errors: {} });
  const { values, errors } = state;
  return (
    <form {...formProps} className={`${form.form} ${form.narrow}`}>
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className={form.field}>
        <label htmlFor="name">What is the group called?</label>
        <p id="name-hint" className={form.hint}>
          Only you, and people who can open something in it, can see this name.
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
      {areas && <AreaField areas={areas} value={values.area} error={errors.area} />}
      <NotSent show={notSent} />
      <div className={form.actions}>
        <button type="submit" className="btn btn-primary" aria-disabled={sending}>
          {sending ? 'Saving…' : submit}
        </button>
        <Link href={cancel} className="btn">
          Cancel
        </Link>
      </div>
    </form>
  );
}
