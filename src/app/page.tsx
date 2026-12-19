import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import { HomeLists } from '@/components/home/HomeLists';
import { SearchForm } from '@/components/home/SearchForm';
import { SearchResults } from '@/components/home/SearchResults';
import { Tiles } from '@/components/home/Tiles';
import { NewProcessLink } from '@/components/new-process/NewProcessLink';
import { api } from '@/server/api';
import { getViewer } from '@/server/viewer';

export default async function HomePage({ searchParams }: PageProps<'/'>) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim();

  if (query) {
    const results = await api.search(query);
    return (
      <>
        <SearchForm query={results.query} />
        <PageHeading title={`Results for “${results.query}”`} />
        <SearchResults results={results} />
        <div>
          <Link href="/" className="btn">
            Clear search
          </Link>
        </div>
      </>
    );
  }

  const [viewer, home] = await Promise.all([getViewer(), api.getHome()]);
  return (
    <>
      <SearchForm />
      <PageHeading title={`Good morning, ${viewer.name.split(' ')[0]}`} action={<NewProcessLink />}>
        <p>{home.summary}</p>
      </PageHeading>
      <Tiles tiles={home.tiles} />
      <HomeLists home={home} />
    </>
  );
}
