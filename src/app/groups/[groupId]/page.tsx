import { notFound } from 'next/navigation';
import { GroupView } from '@/components/groups/GroupView';
import { api } from '@/server/api';
import { groupMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/groups/[groupId]'>) {
  return groupMetadata((await params).groupId);
}

export default async function GroupPage({ params }: PageProps<'/groups/[groupId]'>) {
  const group = await api.getGroup((await params).groupId);
  if (!group) notFound();
  return <GroupView group={group} />;
}
