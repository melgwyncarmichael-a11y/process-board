import 'server-only';
import type { Capabilities, ProcessSummary, Role } from '@/lib/types';
import { type GroupRecord, PEOPLE, type Person, type ProcessRecord } from './sample-data';
import { openQuestions } from './question-status';
import { countsOf } from './source-status';

const membership = (record: ProcessRecord, person: Person) => record.members.find((m) => m.personId === person.id);

const holder = (record: ProcessRecord, role: Role) => {
  const id = record.members.find((m) => m.role === role)?.personId;
  return PEOPLE.find((p) => p.id === id)?.name;
};

/** A named role wins; otherwise open processes and shared teams make someone a viewer. */
export function roleFor(record: ProcessRecord, person: Person): Role | null {
  const member = membership(record, person);
  if (member) return member.role;
  if (record.level === 'open') return 'viewer';
  if (record.level === 'team' && record.teams.some((team) => person.teams.includes(team))) return 'viewer';
  return null;
}

export function capabilitiesFor(record: ProcessRecord, person: Person): Capabilities {
  const role = roleFor(record, person);
  if (!role) throw new Error('No role on this process');
  const is = (...roles: Role[]) => roles.includes(role);
  const canVerifyLaneIds = is('verifier', 'owner') ? (membership(record, person)?.laneIds ?? []) : [];

  return {
    canViewEvidence: !is('viewer') || record.viewersSeeEvidence,
    canEditDraft: is('owner'),
    canVerifyLaneIds,
    canApprove: is('approver'),
    canManageAccess: is('owner'),
    canAcceptSuggestions: is('owner'),
    canAddSources: is('contributor', 'owner'),
    canAnswerQuestions: is('contributor', 'verifier', 'owner'),
    canSaveNumbers: is('contributor', 'owner'),
    canComment: !is('viewer'),
    canSendForVerification: is('owner'),
    canSetSignOffFlag: is('owner') || canVerifyLaneIds.length > 0,
    canChangeScores: is('owner'),
    canSendDecision: is('owner'),
    canExport: record.level !== 'restricted' || is('owner'),
  };
}

/** What this person's browser may receive. Without a role, that is only the name. */
export function summaryFor(record: ProcessRecord, person: Person, groups: GroupRecord[] = []): ProcessSummary {
  const { id, name, area, level, sources, draft, version } = record;
  const role = roleFor(record, person);
  if (!role) return { access: 'none', id, name };
  const group = groups.find((g) => g.id === record.groupId);
  return {
    access: 'granted',
    id,
    name,
    area,
    group: group && { id: group.id, name: group.name },
    level,
    owner: holder(record, 'owner') ?? 'Not chosen',
    approver: holder(record, 'approver'),
    role,
    can: capabilitiesFor(record, person),
    sources: countsOf(sources),
    draft: draft && { number: draft.number, openQuestions: openQuestions(record).length },
    version: version && {
      number: version.number,
      status: version.status,
      verified: version.verifications.length,
      verifiers: version.verifications.length + version.waitingOn.length,
    },
  };
}
