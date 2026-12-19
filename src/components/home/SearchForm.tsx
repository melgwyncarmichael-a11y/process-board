import { ICONS, ICON_SIZE } from '@/components/icons';
import { MAX_QUERY } from '@/lib/search';
import styles from './Home.module.css';

/** A plain form, so search works before, or without, any browser code. */
export function SearchForm({ query = '' }: { query?: string }) {
  return (
    <form role="search" action="/" className={styles.search}>
      <label htmlFor="search" className={styles.searchLabel}>
        <ICONS.search size={ICON_SIZE.label} />
        Search processes, steps and people
      </label>
      <div className={styles.searchRow}>
        <input
          key={query}
          id="search"
          type="search"
          name="q"
          defaultValue={query}
          maxLength={MAX_QUERY}
          placeholder="For example: payroll, laptop, Raj"
          className={styles.input}
        />
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </div>
    </form>
  );
}
