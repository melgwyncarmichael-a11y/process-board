import areas from '@/components/areas/Areas.module.css';
import form from '@/components/form/Form.module.css';
import type { Company } from '@/lib/sources';
import { removeCompany } from '@/server/company-actions';
import { CompanyForm } from './CompanyForm';
import styles from './Sources.module.css';

type Props = { processId: string; companies: Company[]; canAdd: boolean };

export function OutsideCompanies({ processId, companies, canAdd }: Props) {
  return (
    <section className={`${areas.needs} ${styles.companies}`} aria-labelledby="companies-heading">
      <h2 id="companies-heading">Outside companies</h2>
      <p>{canAdd ? 'Does another company do part of this work?' : 'Other companies that do part of this work.'}</p>
      {companies.length > 0 ? (
        <ul className={styles.yours}>
          {companies.map((c) => (
            <li key={c.id}>
              <b>{c.name}</b> <span className={`${form.hint} ${styles.line}`}>{c.does}</span>
              {canAdd && (
                <form action={removeCompany}>
                  <input type="hidden" name="processId" value={processId} />
                  <input type="hidden" name="companyId" value={c.id} />
                  <button type="submit" className={styles.textButton}>
                    Remove <span className="visually-hidden">{c.name}</span>
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        !canAdd && <p className={form.hint}>None marked.</p>
      )}
      {canAdd && <CompanyForm processId={processId} />}
      <p className={form.hint}>They&apos;ll get their own row on the map. They have no login here.</p>
    </section>
  );
}
