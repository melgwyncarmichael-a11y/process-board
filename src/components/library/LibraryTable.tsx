import Link from 'next/link';
import table from '@/components/Table.module.css';
import type { Library, LibraryRow } from '@/lib/library';
import { roleName } from '@/lib/role-name';
import styles from './Library.module.css';
import { StageChip } from './StageChip';

function Restricted() {
  return (
    <span className={styles.restricted}>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <rect x="5" y="11" width="14" height="10" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      Restricted
    </span>
  );
}

const hidden = <span className="visually-hidden">Hidden</span>;

function Row({ row }: { row: LibraryRow }) {
  if (row.access === 'none') {
    return (
      <tr>
        <th scope="row">
          <span className={styles.hiddenName}>{row.name}</span>
          <div className={styles.note}>Name visible, content hidden</div>
        </th>
        <td>{hidden}</td>
        <td>{hidden}</td>
        <td>{row.level === 'restricted' ? <Restricted /> : roleName(row.level)}</td>
        <td>
          <Link href={`/p/${row.id}`} className={`btn ${styles.request}`} aria-label={`Request access to ${row.name}`}>
            Request access
          </Link>
        </td>
        <td>{hidden}</td>
        <td>{hidden}</td>
      </tr>
    );
  }
  return (
    <tr>
      <th scope="row">
        <Link href={`/p/${row.id}`} className={styles.name}>
          {row.name}
        </Link>
      </th>
      <td>{row.area}</td>
      <td>
        <StageChip stage={row.stage} />
      </td>
      <td>{row.level === 'restricted' ? <Restricted /> : row.seenBy}</td>
      <td>
        <span className={table.chip}>{roleName(row.role)}</span>
      </td>
      <td>{row.owner}</td>
      <td className={styles.date}>{row.updated}</td>
    </tr>
  );
}

export function LibraryTable({ library: { rows } }: { library: Library }) {
  if (rows.length === 0) {
    return (
      <div className={styles.empty}>
        <p>No processes match.</p>
        <Link href="/processes" className="btn">
          Clear filters
        </Link>
      </div>
    );
  }
  return (
    <>
      {/* Focusable, so a keyboard can scroll it sideways on a small screen. */}
      <div className={table.scroll} role="region" aria-label="Process list" tabIndex={0}>
        <table className={`${table.table} ${styles.library}`} aria-label="Process list">
          <thead>
            <tr>
              <th scope="col">Process</th>
              <th scope="col">Process area</th>
              <th scope="col">Stage</th>
              <th scope="col">Who can see it</th>
              <th scope="col">Your role</th>
              <th scope="col">Owner</th>
              <th scope="col">Updated</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Row key={row.id} row={row} />
            ))}
          </tbody>
        </table>
      </div>
      <ul aria-label="Who can see a process" className={styles.legend}>
        <li>
          <b>Open:</b> all staff can view the approved map
        </li>
        <li>
          <b>Team:</b> only the listed teams
        </li>
        <li>
          <b>Restricted:</b> named people only
        </li>
      </ul>
    </>
  );
}
