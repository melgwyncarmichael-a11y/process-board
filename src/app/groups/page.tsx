import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import { GroupList } from '@/components/groups/GroupList';
import { ICONS, ICON_SIZE } from '@/components/icons';
import { api } from '@/server/api';

export const metadata = { title: 'Groups' };

export default async function GroupsPage() {
  return (
    <>
      <PageHeading
        title="Groups"
        action={
          <Link href="/groups/new" className="btn btn-primary">
            <ICONS.add size={ICON_SIZE.button} />
            Make a group
          </Link>
        }
      />
      <GroupList groups={await api.getGroups()} />
    </>
  );
}
