import { AreasView } from '@/components/areas/AreasView';
import { api } from '@/server/api';

export const metadata = { title: 'Process areas' };

export default async function AreasPage() {
  return <AreasView data={await api.getAreas()} />;
}
