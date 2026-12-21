import { notFound } from 'next/navigation';
import { PageHeading } from '@/components/PageHeading';
import { ChooseProcesses } from '@/components/groups/ChooseProcesses';
import { Breadcrumb } from '@/components/process/Breadcrumb';
import { api } from '@/server/api';
import { groupMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/groups/[groupId]/processes'>) {
  return groupMetadata((await params).groupId, 'Choose processes');
}

export default async function ChooseProcessesPage({ params }: PageProps<'/groups/[groupId]/processes'>) {
  const group = await api.getGroup((await params).groupId);
  if (!group) notFound();
  return (
    <>
      <Breadcrumb area={group.area} group={group} name="Choose processes" />
      <PageHeading title="Choose processes">
        <p>These are the processes you own in {group.area}. Only a process&apos;s owner can move it.</p>
      </PageHeading>
      <ChooseProcesses group={group} />
    </>
  );
}
