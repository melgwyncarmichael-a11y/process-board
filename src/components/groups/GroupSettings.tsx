import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import form from '@/components/form/Form.module.css';
import type { Group } from '@/lib/groups';
import { removeGroup, renameGroup } from '@/server/group-actions';
import { GroupForm } from './GroupForm';
import styles from './Groups.module.css';

export function GroupSettings({ group: { id, name, area }, removing }: { group: Group; removing: boolean }) {
  if (removing) {
    // The same words every time. A count could hint at processes this person can't open.
    return (
      <>
        <PageHeading title={`Remove ${name}?`}>
          <p>The group goes for everyone. Every process stays, with the same people and access.</p>
        </PageHeading>
        <form action={removeGroup} className={form.actions}>
          <input type="hidden" name="groupId" value={id} />
          <button type="submit" className={`btn ${styles.remove}`}>
            Remove group
          </button>
          <Link href={`/groups/${id}`} className="btn">
            Keep it
          </Link>
        </form>
      </>
    );
  }
  return (
    <>
      <PageHeading title="Group settings" />
      <GroupForm
        action={renameGroup}
        start={{ name, area }}
        hidden={{ groupId: id }}
        submit="Save name"
        cancel={`/groups/${id}`}
      />
      <section className={styles.danger}>
        <h2>Remove this group</h2>
        <p>Every process stays, with the same people and access.</p>
        <div>
          <Link href={`/groups/${id}/settings?remove=1`} className="btn">
            Remove group…
          </Link>
        </div>
      </section>
    </>
  );
}
