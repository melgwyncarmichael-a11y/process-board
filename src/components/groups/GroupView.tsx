import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import { AreaTable } from '@/components/areas/AreaTable';
import areas from '@/components/areas/Areas.module.css';
import { NeedsYou } from '@/components/areas/NeedsYou';
import form from '@/components/form/Form.module.css';
import { NewProcessLink } from '@/components/new-process/NewProcessLink';
import { Breadcrumb } from '@/components/process/Breadcrumb';
import type { Group } from '@/lib/groups';

export function GroupView({ group: { id, name, area, creator, canManage, summary, rows, tasks, choices } }: { group: Group }) {
  return (
    <>
      <Breadcrumb area={area} name={name} />
      <PageHeading
        title={name}
        action={
          <div className={form.actions}>
            <NewProcessLink groupId={id} />
            {choices.length > 0 && (
              <Link href={`/groups/${id}/processes`} className="btn">
                Choose processes
              </Link>
            )}
            {canManage && (
              <Link href={`/groups/${id}/settings`} className="btn">
                Group settings
              </Link>
            )}
          </div>
        }
      >
        <p>{summary}</p>
        <p className={form.hint}>Made by {creator}. Being in a group doesn&apos;t change who can see a process.</p>
      </PageHeading>
      {rows.length === 0 ? (
        // Never "empty": it may hold processes this person can't open.
        <section className={areas.none}>
          <h2>Nothing you can open here yet</h2>
          <p>Map a new process here, or choose ones you already own.</p>
          <p className={form.hint}>Only you, and people who can open something in this group, can see it.</p>
        </section>
      ) : (
        <div className={areas.columns}>
          <div className={areas.main}>
            <section className={areas.section}>
              <h2>Processes</h2>
              <AreaTable rows={rows} showArea={false} />
            </section>
          </div>
          <NeedsYou tasks={tasks} />
        </div>
      )}
    </>
  );
}
