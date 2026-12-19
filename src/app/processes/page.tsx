import { PageHeading } from '@/components/PageHeading';
import { FilterBar } from '@/components/library/FilterBar';
import { LibraryTable } from '@/components/library/LibraryTable';
import { NewProcessLink } from '@/components/new-process/NewProcessLink';
import { api } from '@/server/api';

export const metadata = { title: 'Processes' };

const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value);

export default async function ProcessesPage({ searchParams }: PageProps<'/processes'>) {
  const { show, area, q } = await searchParams;
  const library = await api.getLibrary({ show: first(show), area: first(area), q: first(q) });
  return (
    <>
      <PageHeading title="Processes" action={<NewProcessLink />}>
        <p>Every process you&apos;re allowed to know about. Some show only their name, unless you have access.</p>
      </PageHeading>
      <FilterBar library={library} />
      <LibraryTable library={library} />
    </>
  );
}
