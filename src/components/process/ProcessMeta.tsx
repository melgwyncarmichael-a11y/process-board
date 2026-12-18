import { roleName } from '@/lib/role-name';
import type { GrantedProcess } from '@/lib/types';

export function ProcessMeta({ process: p }: { process: GrantedProcess }) {
  return (
    <p>
      {roleName(p.level)} access · Owner: {p.owner} · Your role: {roleName(p.role)}
    </p>
  );
}
