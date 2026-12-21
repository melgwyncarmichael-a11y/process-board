import Link from 'next/link';
import table from '@/components/Table.module.css';
import { StageChip } from '@/components/library/StageChip';
import type { AreaRow } from '@/lib/areas';
import styles from './Areas.module.css';

export function AreaTable({ rows, showArea = true }: { rows: AreaRow[]; showArea?: boolean }) {
  return (
    // Focusable, so a keyboard can scroll it sideways on a small screen.
    <div className={table.scroll} role="region" aria-label="Processes" tabIndex={0}>
      <table className={`${table.table} ${styles.processes}`} aria-label="Processes">
        <thead>
          <tr>
            <th scope="col">Process</th>
            {showArea && <th scope="col">Process area</th>}
            <th scope="col">Stage</th>
            <th scope="col">Sources</th>
            <th scope="col">Open questions</th>
            <th scope="col">Owner</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">
                <Link href={`/p/${row.id}`} className={styles.name}>
                  {row.name}
                </Link>
              </th>
              {showArea && <td>{row.area}</td>}
              <td>
                <StageChip stage={row.stage} />
              </td>
              <td>{row.sources}</td>
              <td>
                {row.openQuestions ?? (
                  <>
                    <span aria-hidden="true">–</span>
                    <span className="visually-hidden">No draft yet</span>
                  </>
                )}
              </td>
              <td>{row.owner}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
