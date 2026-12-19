import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { ICONS, ICON_SIZE } from '@/components/icons';
import table from '@/components/Table.module.css';
import type { Task, TaskKind } from '@/lib/home';
import styles from './Home.module.css';

const KIND: Record<TaskKind, { word: string; Icon: LucideIcon }> = {
  verify: { word: 'Verify', Icon: ICONS.verify },
  approve: { word: 'Approve', Icon: ICONS.approve },
  answer: { word: 'Answer', Icon: ICONS.answer },
  access_request: { word: 'Access request', Icon: ICONS.accessRequest },
  consent: { word: 'Consent', Icon: ICONS.consent },
};

function KindTag({ kind }: { kind: TaskKind }) {
  const { word, Icon } = KIND[kind];
  return (
    <span className={table.chip}>
      <Icon size={ICON_SIZE.chip} />
      {word}
    </span>
  );
}

export function TaskTable({ tasks }: { tasks: Task[] }) {
  return (
    // Focusable, so a keyboard can scroll it sideways on a small screen.
    <div className={table.scroll} role="region" aria-labelledby="tasks-heading" tabIndex={0}>
      <table className={`${table.table} ${styles.tasks}`} aria-labelledby="tasks-heading">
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
                <KindTag kind={task.kind} />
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
