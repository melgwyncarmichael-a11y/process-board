import Link from 'next/link';
import type { Task, TaskKind } from '@/lib/home';
import styles from './Home.module.css';

const KIND: Record<TaskKind, string> = {
  verify: 'Verify',
  approve: 'Approve',
  answer: 'Answer',
  access_request: 'Access request',
  consent: 'Consent',
};

export function TaskTable({ tasks }: { tasks: Task[] }) {
  return (
    // Focusable, so a keyboard can scroll it sideways on a small screen.
    <div className={styles.scroll} role="region" aria-labelledby="tasks-heading" tabIndex={0}>
      <table className={styles.table} aria-labelledby="tasks-heading">
        <thead>
          <tr>
            <th scope="col">Type</th>
            <th scope="col">Task</th>
            <th scope="col">Due</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id}>
              <td>
                <span className={styles.chip}>{KIND[task.kind]}</span>
              </td>
              <td>
                <b>{task.title}</b>
                <div className={styles.detail}>{task.detail}</div>
                {task.blocking && <div className={styles.blocking}>Blocking someone</div>}
              </td>
              <td className={styles.due}>{task.due}</td>
              <td className={styles.action}>
                <Link href={task.href} className="btn btn-primary" aria-label={`${task.action}: ${task.title}, ${task.detail}`}>
                  {task.action}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
