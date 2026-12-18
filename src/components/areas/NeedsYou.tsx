import Link from 'next/link';
import type { Task } from '@/lib/home';
import styles from './Areas.module.css';

export function NeedsYou({ tasks }: { tasks: Task[] }) {
  return (
    <section className={`${styles.needs} ${tasks.length > 0 ? styles.waiting : ''}`}>
      <h2>Needs you</h2>
      {tasks.length === 0 ? (
        <p>Nothing needs you right now.</p>
      ) : (
        <ul aria-label="Needs you" className={styles.tasks}>
          {tasks.map((task) => (
            <li key={task.id}>
              <Link href={task.href} className={styles.task}>
                <b>{task.title}</b>{' '}
                <span className={styles.status}>
                  {task.detail} · {task.due}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
