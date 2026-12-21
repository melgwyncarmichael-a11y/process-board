import { PageHeading } from '@/components/PageHeading';
import { GroupForm } from '@/components/groups/GroupForm';
import { api } from '@/server/api';
import { createGroup } from '@/server/group-actions';

export const metadata = { title: 'Make a group' };

export default async function NewGroupPage() {
  const { areas } = await api.getNewProcessOptions();
  return (
    <>
      <PageHeading title="Make a group">
        <p>Keep related processes together. Being in a group doesn&apos;t change who can see them.</p>
      </PageHeading>
      <GroupForm
        action={createGroup}
        start={{ name: '', area: '' }}
        hidden={{ attempt: crypto.randomUUID() }}
        areas={areas}
        submit="Make group"
        cancel="/groups"
      />
    </>
  );
}
