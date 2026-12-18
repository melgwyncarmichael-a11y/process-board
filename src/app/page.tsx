import { PageHeading } from '@/components/PageHeading';
import { HomeLists } from '@/components/home/HomeLists';
import { Tiles } from '@/components/home/Tiles';
import { api } from '@/server/api';
import { getViewer } from '@/server/viewer';

export default async function HomePage() {
  const [viewer, home] = await Promise.all([getViewer(), api.getHome()]);
  return (
    <>
      <PageHeading title={`Good morning, ${viewer.name.split(' ')[0]}`}>
        <p>{home.summary}</p>
      </PageHeading>
      <Tiles tiles={home.tiles} />
      <HomeLists home={home} />
    </>
  );
}
