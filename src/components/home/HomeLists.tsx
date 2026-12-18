import Link from 'next/link';
import type { HomeData } from '@/lib/home';
import { ActivityList } from './ActivityList';
import styles from './Home.module.css';
import { ProcessList } from './ProcessList';
import { TaskTable } from './TaskTable';

export function HomeLists({ home }: { home: HomeData }) {
  return (
    <div className={styles.columns}>
      <section className={styles.section} aria-labelledby="tasks-heading">
        <h2 id="tasks-heading">Your tasks</h2>
        {home.tasks.length > 0 ? <TaskTable tasks={home.tasks} /> : <p>Nothing needs you right now.</p>}
      </section>
      <div className={styles.side}>
        {home.yours.length > 0 && <ProcessList title="Your processes" items={home.yours} />}
        {home.canView.length > 0 && <ProcessList title="Processes you can view" items={home.canView} />}
        <div>
          <Link href="/processes" className={styles.more}>
            All processes
          </Link>
        </div>
        <ActivityList items={home.activity} />
      </div>
    </div>
  );
}
