'use client';

import { useEffect } from 'react';
import form from '@/components/form/Form.module.css';
import { NotSent } from '@/components/form/NotSent';
import { Problem } from '@/components/form/Problem';
import { problemMark, useServerForm } from '@/components/form/useServerForm';
import { type CompanyState, MAX_DOES, MAX_NAME } from '@/lib/sources';
import { addCompany } from '@/server/company-actions';
import styles from './Sources.module.css';

const START: CompanyState = { values: { name: '', does: '' }, errors: {} };

export function CompanyForm({ processId }: { processId: string }) {
  const { state, sending, notSent, form: formProps } = useServerForm(addCompany, START);
  const { values, errors, added } = state;
  const { ref } = formProps;

  // Ready for the next one.
  useEffect(() => {
    if (!state.added) return;
    ref.current?.reset();
    ref.current?.querySelector<HTMLElement>('#company-name')?.focus();
  }, [state, ref]);

  return (
    <form {...formProps} className={styles.section}>
      <input type="hidden" name="processId" value={processId} />
      <div className={form.field}>
        <label htmlFor="company-name">Company name</label>
        <input
          id="company-name"
          name="name"
          type="text"
          maxLength={MAX_NAME}
          autoComplete="off"
          defaultValue={values.name}
          aria-describedby={errors.name && 'company-name-problem'}
          aria-invalid={Boolean(errors.name)}
          data-problem={problemMark(errors.name)}
        />
        <Problem id="company-name-problem">{errors.name}</Problem>
      </div>
      <div className={form.field}>
        <label htmlFor="company-does">What do they do?</label>
        <input
          id="company-does"
          name="does"
          type="text"
          maxLength={MAX_DOES}
          autoComplete="off"
          defaultValue={values.does}
          aria-describedby={errors.does && 'company-does-problem'}
          aria-invalid={Boolean(errors.does)}
          data-problem={problemMark(errors.does)}
        />
        <Problem id="company-does-problem">{errors.does}</Problem>
      </div>
      <p role="status" className={styles.message}>
        {added && !notSent && `Added ${added}.`}
      </p>
      <NotSent show={notSent} />
      <div>
        <button type="submit" className="btn" aria-disabled={sending}>
          {sending ? 'Adding…' : 'Add company'}
        </button>
      </div>
    </form>
  );
}
