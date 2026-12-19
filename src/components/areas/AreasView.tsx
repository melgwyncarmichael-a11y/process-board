import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import { NewProcessLink } from '@/components/new-process/NewProcessLink';
import type { Areas } from '@/lib/areas';
import { AreaCards } from './AreaCards';
import { AreaTable } from './AreaTable';
import styles from './Areas.module.css';
import { NeedsYou } from './NeedsYou';
import { NoProcesses } from './NoProcesses';

export function AreasView({ data: { company, summary, cards, rows, tasks } }: { data: Areas }) {
  if (rows.length === 0) {
    return (
      <>
        <PageHeading title={company} />
        <NoProcesses />
      </>
    );
  }
  return (
    <>
      <PageHeading title={company} action={<NewProcessLink />}>
        <p>{summary}</p>
      </PageHeading>
      <div className={styles.columns}>
        <div className={styles.main}>
          <section className={styles.section}>
            <h2>Process areas</h2>
            <AreaCards cards={cards} />
          </section>
          <section className={styles.section}>
            <h2>Processes</h2>
            <AreaTable rows={rows} />
            <div>
              <Link href="/processes" className={styles.more}>
                All processes
              </Link>
            </div>
          </section>
        </div>
        <NeedsYou tasks={tasks} />
      </div>
    </>
  );
}
