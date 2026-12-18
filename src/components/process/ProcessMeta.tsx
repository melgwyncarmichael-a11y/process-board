import type { GrantedProcess } from '@/lib/types';

const capitalise = (word: string) => word[0].toUpperCase() + word.slice(1);

export function ProcessMeta({ process: p }: { process: GrantedProcess }) {
  return (
    <p>
      {capitalise(p.level)} access · Owner: {p.owner} · Your role: {capitalise(p.role)}
    </p>
  );
}
