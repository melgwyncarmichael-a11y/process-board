import type { Capabilities, Role } from '@/lib/types';
import { capabilitiesFor, roleFor, summaryFor } from './access';
import { PEOPLE, PROCESSES } from './sample-data';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const process = (id: string) => PROCESSES.find((p) => p.id === id)!;

const WHO = ['mei-lin', 'raj-kumar', 'daniel-ong', 'farah-aziz', 'ben-carter', 'priya-nair', 'siti-rahman'];
const TABLE: Record<string, (Role | null)[]> = {
  onboarding: ['owner', 'verifier', 'approver', 'contributor', 'viewer', null, 'verifier'],
  recruitment: ['verifier', null, 'approver', 'contributor', 'viewer', null, null],
  'payroll-changes': ['owner', null, null, null, null, null, null],
  'expense-claims': ['viewer', 'viewer', 'approver', 'viewer', 'viewer', 'contributor', 'verifier'],
  'supplier-onboarding': ['viewer', null, null, null, null, 'contributor', null],
  'disciplinary-cases': [null, null, 'owner', null, null, null, null],
};

const cells = Object.entries(TABLE).flatMap(([id, roles]) => roles.map((role, i) => [WHO[i], id, role] as const));
test.each(cells)('%s on %s is %s', (who, id, role) => {
  expect(roleFor(process(id), person(who))).toBe(role);
});

test.each(PROCESSES.map((p) => [p.id, p] as const))('%s has one owner, who is not the approver', (_, p) => {
  const holders = (role: Role) => p.members.filter((m) => m.role === role).map((m) => m.personId);
  expect(holders('owner')).toHaveLength(1);
  expect(holders('approver').length).toBeLessThanOrEqual(1);
  expect(holders('approver')).not.toContain(holders('owner')[0]);
  for (const m of p.members) expect(person(m.personId), m.personId).toBeDefined();
  expect(new Set(p.members.map((m) => m.personId)).size).toBe(p.members.length);
});

const NOTHING: Capabilities = {
  canViewEvidence: false,
  canEditDraft: false,
  canVerifyLaneIds: [],
  canApprove: false,
  canManageAccess: false,
  canAcceptSuggestions: false,
  canAddSources: false,
  canAnswerQuestions: false,
  canSaveNumbers: false,
  canComment: false,
  canSendForVerification: false,
  canSetSignOffFlag: false,
  canChangeScores: false,
  canSendDecision: false,
  canExport: true,
};

test.each<[string, Partial<Capabilities>]>([
  ['ben-carter', {}],
  ['farah-aziz', { canViewEvidence: true, canAddSources: true, canAnswerQuestions: true, canSaveNumbers: true, canComment: true }],
  [
    'raj-kumar',
    {
      canViewEvidence: true,
      canAnswerQuestions: true,
      canComment: true,
      canVerifyLaneIds: ['it'],
      canSetSignOffFlag: true,
    },
  ],
  ['daniel-ong', { canViewEvidence: true, canComment: true, canApprove: true }],
  [
    'mei-lin',
    {
      canViewEvidence: true,
      canEditDraft: true,
      canVerifyLaneIds: ['hr-operations'],
      canManageAccess: true,
      canAcceptSuggestions: true,
      canAddSources: true,
      canAnswerQuestions: true,
      canSaveNumbers: true,
      canComment: true,
      canSendForVerification: true,
      canSetSignOffFlag: true,
      canChangeScores: true,
      canSendDecision: true,
    },
  ],
])('%s can do exactly what their role allows on Onboarding', (who, allowed) => {
  expect(capabilitiesFor(process('onboarding'), person(who))).toEqual({ ...NOTHING, ...allowed });
});

test('viewers see evidence only when the owner allows it', () => {
  const p = { ...process('onboarding'), viewersSeeEvidence: true };
  expect(capabilitiesFor(p, person('ben-carter')).canViewEvidence).toBe(true);
});

test('only the owner can export a restricted process', () => {
  const p = process('disciplinary-cases');
  expect(capabilitiesFor(p, person('daniel-ong')).canExport).toBe(true);
  expect(capabilitiesFor(p, person('grace-lim')).canExport).toBe(false);
});

test('someone with no role has no capabilities to ask for', () => {
  expect(() => capabilitiesFor(process('disciplinary-cases'), person('mei-lin'))).toThrow('No role on this process');
});

test('a summary without access is only the name', () => {
  expect(summaryFor(process('disciplinary-cases'), person('mei-lin'))).toEqual({
    access: 'none',
    id: 'disciplinary-cases',
    name: 'Disciplinary cases',
  });
});

test('a summary with access names the owner and approver', () => {
  expect(summaryFor(process('onboarding'), person('raj-kumar'))).toMatchObject({
    access: 'granted',
    level: 'team',
    owner: 'Mei Lin',
    role: 'verifier',
    approver: 'Daniel Ong',
  });
});
