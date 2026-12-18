import 'server-only';
import type { AccessLevel, DraftSummary, Role, SourceCounts, VersionSummary } from '@/lib/types';

// Harbourline Services is made up, and so is everyone and everything in this file.

export type Person = { id: string; name: string; job: string; teams: string[] };

export type ProcessRecord = {
  id: string;
  name: string;
  area: string;
  level: AccessLevel;
  /** For team access: anyone in these teams is at least a viewer. */
  teams: string[];
  viewersSeeEvidence: boolean;
  /** laneIds: the teams' steps a verifier, or an owner who does some of the work, may verify. */
  members: { personId: string; role: Role; laneIds?: string[] }[];
  sources: SourceCounts;
  draft?: DraftSummary;
  version?: VersionSummary;
};

export const PEOPLE: Person[] = [
  { id: 'mei-lin', name: 'Mei Lin', job: 'HR operations', teams: ['HR'] },
  { id: 'raj-kumar', name: 'Raj Kumar', job: 'IT', teams: ['IT'] },
  { id: 'daniel-ong', name: 'Daniel Ong', job: 'Head of HR', teams: ['HR'] },
  { id: 'farah-aziz', name: 'Farah Aziz', job: 'Recruitment coordinator', teams: ['Talent'] },
  { id: 'ben-carter', name: 'Ben Carter', job: 'Sales manager', teams: ['Sales', 'Managers'] },
  { id: 'priya-nair', name: 'Priya Nair', job: 'Finance', teams: ['Finance'] },
  { id: 'siti-rahman', name: 'Siti Rahman', job: 'Payroll', teams: ['Payroll'] },
  { id: 'arjun-rao', name: 'Arjun Rao', job: 'Sales manager', teams: ['Sales', 'Managers'] },
  { id: 'tan-wei-ling', name: 'Tan Wei Ling', job: 'Finance', teams: ['Finance'] },
  { id: 'omar-hassan', name: 'Omar Hassan', job: 'Procurement', teams: ['Procurement'] },
  { id: 'grace-lim', name: 'Grace Lim', job: 'Legal', teams: ['Legal'] },
];

export const PROCESSES: ProcessRecord[] = [
  {
    id: 'onboarding',
    name: 'Onboarding',
    area: 'Hire to retire',
    level: 'team',
    teams: ['HR', 'IT', 'Payroll', 'Managers'],
    viewersSeeEvidence: false,
    members: [
      { personId: 'mei-lin', role: 'owner', laneIds: ['hr-operations'] },
      { personId: 'daniel-ong', role: 'approver' },
      { personId: 'raj-kumar', role: 'verifier', laneIds: ['it'] },
      { personId: 'siti-rahman', role: 'verifier', laneIds: ['payroll'] },
      { personId: 'arjun-rao', role: 'verifier', laneIds: ['hiring-manager'] },
      { personId: 'farah-aziz', role: 'contributor' },
    ],
    sources: { read: 4, onHold: 1 },
    draft: { number: 3, openQuestions: 0 },
    version: { number: 1, status: 'in_review', verified: 3, verifiers: 4 },
  },
  {
    id: 'recruitment',
    name: 'Recruitment',
    area: 'Hire to retire',
    level: 'team',
    teams: ['HR', 'Talent', 'Managers'],
    viewersSeeEvidence: false,
    members: [
      { personId: 'arjun-rao', role: 'owner' },
      { personId: 'daniel-ong', role: 'approver' },
      { personId: 'mei-lin', role: 'verifier', laneIds: ['hr-operations'] },
      { personId: 'farah-aziz', role: 'contributor' },
    ],
    sources: { read: 9, onHold: 0 },
    draft: { number: 2, openQuestions: 4 },
  },
  {
    id: 'payroll-changes',
    name: 'Payroll changes',
    area: 'Hire to retire',
    level: 'restricted',
    teams: [],
    viewersSeeEvidence: false,
    members: [{ personId: 'mei-lin', role: 'owner' }],
    sources: { read: 2, onHold: 1 },
  },
  {
    id: 'expense-claims',
    name: 'Expense claims',
    area: 'Record to report',
    level: 'open',
    teams: [],
    viewersSeeEvidence: false,
    members: [
      { personId: 'tan-wei-ling', role: 'owner' },
      { personId: 'daniel-ong', role: 'approver' },
      { personId: 'priya-nair', role: 'contributor' },
    ],
    sources: { read: 6, onHold: 0 },
    draft: { number: 4, openQuestions: 0 },
    version: { number: 2, status: 'approved', verified: 3, verifiers: 3 },
  },
  {
    id: 'supplier-onboarding',
    name: 'Supplier onboarding',
    area: 'Procure to pay',
    level: 'team',
    teams: ['Finance', 'Procurement'],
    viewersSeeEvidence: false,
    members: [
      { personId: 'omar-hassan', role: 'owner' },
      { personId: 'priya-nair', role: 'contributor' },
      { personId: 'mei-lin', role: 'viewer' },
    ],
    sources: { read: 3, onHold: 0 },
    draft: { number: 1, openQuestions: 2 },
  },
  {
    id: 'disciplinary-cases',
    name: 'Disciplinary cases',
    area: 'Hire to retire',
    level: 'restricted',
    teams: [],
    viewersSeeEvidence: false,
    members: [
      { personId: 'daniel-ong', role: 'owner' },
      { personId: 'grace-lim', role: 'approver' },
    ],
    sources: { read: 2, onHold: 0 },
    draft: { number: 2, openQuestions: 0 },
    version: { number: 1, status: 'approved', verified: 2, verifiers: 2 },
  },
];
