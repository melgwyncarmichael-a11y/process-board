import { switchPerson } from '@/server/switch-person';
import { demoPeople } from '@/server/viewer';
import styles from './Shell.module.css';

export function PersonSwitcher({ currentId }: { currentId: string }) {
  return (
    <form action={switchPerson} className={styles.switcher}>
      <label htmlFor="person">View as (development only)</label>
      <select key={currentId} id="person" name="person" defaultValue={currentId} className={styles.select}>
        {demoPeople().map(({ person, role }) => (
          <option key={person.id} value={person.id}>
            {person.name}, {role}
          </option>
        ))}
      </select>
      <button type="submit" className="btn">
        Switch
      </button>
    </form>
  );
}
