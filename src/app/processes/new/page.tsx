import { PageHeading } from '@/components/PageHeading';
import { NewProcessForm } from '@/components/new-process/NewProcessForm';
import styles from '@/components/new-process/NewProcess.module.css';
import { WhatHappensNext } from '@/components/new-process/WhatHappensNext';
import { Breadcrumb } from '@/components/process/Breadcrumb';
import { api } from '@/server/api';

export const metadata = { title: 'Map a new process' };

export default async function NewProcessPage() {
  const options = await api.getNewProcessOptions();
  return (
    <>
      <Breadcrumb name="New process" />
      <PageHeading title="Map a new process">
        <p>Four questions, then you add what shows how the work gets done today.</p>
      </PageHeading>
      <div className={styles.columns}>
        <NewProcessForm options={options} attempt={crypto.randomUUID()} />
        <WhatHappensNext />
      </div>
    </>
  );
}
