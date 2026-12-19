import Link from 'next/link';
import { ICONS, ICON_SIZE } from '@/components/icons';
import { type Library, SHOW, type Show, libraryHref } from '@/lib/library';
import { MAX_QUERY } from '@/lib/search';
import styles from './Library.module.css';

const LABEL: Record<Show, string> = {
  all: 'All you can see',
  yours: 'Yours',
  review: 'Needs your review',
  approved: 'Approved',
  restricted: 'Restricted',
};

/** Links and a plain form, so filters work before, or without, any browser code. */
export function FilterBar({ library: { filters, areas, counts } }: { library: Library }) {
  return (
    <div className={styles.filters}>
      <nav aria-label="Filter processes">
        <ul className={styles.chips}>
          {SHOW.map((show) => (
            <li key={show}>
              <Link
                href={libraryHref(filters, { show })}
                className={`btn ${show === filters.show ? 'btn-primary' : ''}`}
                aria-current={show === filters.show ? 'true' : undefined}
              >
                {LABEL[show]} ({counts[show]})
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {/* The key gives the fields fresh values whenever the filters change. */}
      <form role="search" action="/processes" className={styles.form} key={libraryHref(filters, {})}>
        {filters.show !== 'all' && <input type="hidden" name="show" value={filters.show} />}
        <div className={`${styles.field} ${styles.wide}`}>
          <label htmlFor="library-search" className={styles.searchLabel}>
            <ICONS.search size={ICON_SIZE.label} />
            Process, step or owner
          </label>
          <input id="library-search" type="search" name="q" defaultValue={filters.query} maxLength={MAX_QUERY} />
        </div>
        <div className={styles.field}>
          <label htmlFor="library-area">Process area</label>
          <select id="library-area" name="area" defaultValue={filters.area ?? ''}>
            <option value="">All process areas</option>
            {areas.map((area) => (
              <option key={area}>{area}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>
    </div>
  );
}
