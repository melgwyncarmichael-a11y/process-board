import Link from 'next/link';
import form from '@/components/form/Form.module.css';
import { ICONS, ICON_SIZE } from '@/components/icons';
import table from '@/components/Table.module.css';
import { KINDS, type SourceRow } from '@/lib/sources';
import styles from './Sources.module.css';

const STATUS = {
  read: 'Read',
  ready: 'Ready',
  transcribing: 'Transcribing',
  on_hold: 'On hold',
  refused: 'Not used',
} satisfies Record<SourceRow['status'], string>;

function Row({ row, base }: { row: SourceRow; base: string }) {
  const Icon = ICONS[row.kind];
  const held = row.status === 'on_hold' || row.status === 'refused';
  return (
    <tr>
      <th scope="row" className={styles.name}>
        {row.name} <span className={`${form.hint} ${styles.line}`}>{row.size}</span>
      </th>
      <td>
        <span className={styles.kind}>
          <Icon size={ICON_SIZE.label} />
          {KINDS[row.kind]}
        </span>
      </td>
      <td className={styles.consent}>
        <span className={held ? styles.held : undefined}>{row.consent}</span>
        {row.note && <span className={`${form.hint} ${styles.line}`}>{row.note}</span>}
        {row.canChangeAnswer && (
          <Link href={`${base}?answer=${row.id}`} className={styles.link}>
            Change my answer{' '}<span className="visually-hidden">about {row.name}</span>
          </Link>
        )}
        {row.canRecordPermission && (
          <Link href={`${base}?permission=${row.id}`} className={styles.link}>
            Say how they agreed{' '}<span className="visually-hidden">to {row.name}</span>
          </Link>
        )}
      </td>
      <td className={held ? styles.held : styles.status}>
        {STATUS[row.status]}
        {row.status === 'transcribing' && (
          <>
            , {row.progress}%
            <span className={styles.bar} aria-hidden="true">
              <span style={{ width: `${row.progress}%` }} />
            </span>
          </>
        )}
      </td>
      <td>
        {row.canRemove && (
          <Link href={`${base}/${row.id}/remove`} className={styles.link}>
            Remove{' '}<span className="visually-hidden">{row.name}</span>
          </Link>
        )}
      </td>
    </tr>
  );
}

export function SourceTable({ processId, rows }: { processId: string; rows: SourceRow[] }) {
  return (
    <div className={table.scroll} tabIndex={0} role="region" aria-label="Sources table">
      <table className={`${table.table} ${styles.sources}`} aria-label="Sources">
        <thead>
          <tr>
            <th scope="col">Source</th>
            <th scope="col">Type</th>
            <th scope="col">Consent</th>
            <th scope="col">Status</th>
            <th scope="col">
              <span className="visually-hidden">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row key={row.id} row={row} base={`/p/${processId}/sources`} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
