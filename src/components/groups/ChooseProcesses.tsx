import Link from 'next/link';
import form from '@/components/form/Form.module.css';
import type { Group } from '@/lib/groups';
import { chooseProcesses } from '@/server/group-actions';
import styles from './Groups.module.css';

export function ChooseProcesses({ group: { id, name, area, choices } }: { group: Group }) {
  if (choices.length === 0) return <p>You don&apos;t own any processes in {area}.</p>;
  return (
    <form action={chooseProcesses} className={`${form.form} ${form.narrow}`}>
      <input type="hidden" name="groupId" value={id} />
      <fieldset className={styles.choices}>
        <legend>Which of your processes are in {name}?</legend>
        {choices.map((choice) => (
          <div key={choice.id} className={styles.choice}>
            <input type="hidden" name="shown" value={choice.id} />
            <label>
              <input
                type="checkbox"
                name="processes"
                value={choice.id}
                defaultChecked={choice.inGroup}
                aria-describedby={choice.elsewhere && `elsewhere-${choice.id}`}
              />
              {choice.name}
            </label>
            {choice.elsewhere && (
              <p id={`elsewhere-${choice.id}`} className={form.hint}>
                Now in {choice.elsewhere}. Ticking it moves it here.
              </p>
            )}
          </div>
        ))}
      </fieldset>
      <div className={form.actions}>
        <button type="submit" className="btn btn-primary">
          Save
        </button>
        <Link href={`/groups/${id}`} className="btn">
          Cancel
        </Link>
      </div>
    </form>
  );
}
