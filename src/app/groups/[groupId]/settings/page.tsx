import { notFound } from 'next/navigation';
import { GroupSettings } from '@/components/groups/GroupSettings';
import { Breadcrumb } from '@/components/process/Breadcrumb';
import { api } from '@/server/api';
import { groupMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/groups/[groupId]/settings'>) {
  return groupMetadata((await params).groupId, 'Group settings', (g) => g.canManage);
}

export default async function GroupSettingsPage({ params, searchParams }: PageProps<'/groups/[groupId]/settings'>) {
  const group = await api.getGroup((await params).groupId);
  if (!group?.canManage) notFound();
  return (
    <>
      <Breadcrumb area={group.area} group={group} name="Group settings" />
      <GroupSettings group={group} removing={(await searchParams).remove === '1'} />
    </>
  );
}
