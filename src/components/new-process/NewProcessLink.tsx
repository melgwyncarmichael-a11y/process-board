import Link from 'next/link';
import { ICONS, ICON_SIZE } from '@/components/icons';

export function NewProcessLink({ first = false }: { first?: boolean }) {
  return (
    <Link href="/processes/new" className="btn btn-primary">
      <ICONS.add size={ICON_SIZE.button} />
      {first ? 'Map your first process' : 'Map a new process'}
    </Link>
  );
}
