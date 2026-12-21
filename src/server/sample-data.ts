import 'server-only';
import type { Answer, SourceKind } from '@/lib/sources';
import type { AccessLevel, Role, VersionStatus } from '@/lib/types';
import type { Due } from '@/lib/when';

// Harbourline Services is made up, and so is everyone and everything in this file.

/** The sample data is frozen at this moment, so "Today" and "10 min ago" always make sense. */
export const SAMPLE_NOW_TEXT = '2026-12-18T09:30:00+08:00';
export const SAMPLE_NOW = new Date(SAMPLE_NOW_TEXT);

export const COMPANY = 'Harbourline Services';

/** planned: how many processes the company means to map, whether or not they exist here yet. */
export const AREAS = [
  { name: 'Hire to retire', planned: 5 },
  { name: 'Order to cash', planned: 5 },
  { name: 'Procure to pay', planned: 5 },
  { name: 'Record to report', planned: 4 },
];

/** Processes kept together. Being in a group never changes who can see a process. */
export type GroupRecord = { id: string; name: string; area: string; creatorId: string };

// New groups get random IDs, because an ID made from the name would show it in the address.
export const GROUPS: GroupRecord[] = [
  { id: 'new-starters-sample', name: 'New starters', area: 'Hire to retire', creatorId: 'mei-lin' },
  { id: 'people-cases-sample', name: 'People cases', area: 'Hire to retire', creatorId: 'daniel-ong' },
];

export type Person = { id: string; name: string; job: string; teams: string[] };

export type SourceRecord = {
  id: string;
  name: string;
  kind: SourceKind;
  size: string;
  addedBy: string;
  consent:
    | { type: 'people'; people: { personId: string; answer: Answer; due?: Due }[] }
    /** Someone outside the company: on hold until a note says how they agreed. */
    | { type: 'outside'; note?: string; recordedBy?: string }
    | { type: 'not_needed' };
  /** Turning speech into text, 0 to 100. */
  progress?: number;
  /** A draft has read it. */
  used?: boolean;
  /** What tasks call it, if not its name. */
  inTasks?: string;
};

export type CompanyRecord = { id: string; name: string; does: string };

export type ProcessRecord = {
  id: string;
  name: string;
  updatedAt: string;
  area: string;
  groupId?: string;
  level: AccessLevel;
  /** For team access: anyone in these teams is at least a viewer. */
  teams: string[];
  viewersSeeEvidence: boolean;
  /** laneIds: the teams' steps a verifier, or an owner who does some of the work, may verify. */
  members: { personId: string; role: Role; laneIds?: string[] }[];
  sources: SourceRecord[];
  /** Outside companies that do part of the work. They have no login. */
  companies?: CompanyRecord[];
  draft?: { number: number };
  /** Open questions from the AI, by who should answer them. */
  questionsFor?: { personId: string; count: number; pushBacks: number; due: Due }[];
  accessRequests?: { personId: string; role: Role; due: Due }[];
  steps?: { id: string; name: string; team: string }[];
  version?: {
    number: number;
    status: VersionStatus;
    verifications: { personId: string; steps: number; at: string }[];
    waitingOn: { personId: string; steps: number; due: Due }[];
  };
};

export type ActivityRecord = {
  id: string;
  processId: string;
  actor: string;
  text: string;
  at: string;
  /** For comments: what was said, and the wording for viewers, who don't see comments or draft steps. */
  comment?: string;
  viewerText?: string;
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

const given = (...ids: string[]): SourceRecord['consent'] => ({
  type: 'people',
  people: ids.map((personId) => ({ personId, answer: 'given' })),
});
const waiting = (personId: string): SourceRecord['consent'] => ({
  type: 'people',
  people: [{ personId, answer: 'waiting', due: { date: '2026-12-20', by: 'week' } }],
});
const official: SourceRecord['consent'] = { type: 'not_needed' };

type Listed = [name: string, kind: SourceKind, size: string, consent: SourceRecord['consent'], rest?: Partial<SourceRecord>];
const sourcesBy = (addedBy: string, list: Listed[]): SourceRecord[] =>
  list.map(([name, kind, size, consent, rest], i) => ({ id: `s${i + 1}`, name, kind, size, addedBy, consent, ...rest }));
const used = { used: true };

export const PROCESSES: ProcessRecord[] = [
  {
    id: 'onboarding',
    groupId: 'new-starters-sample',
    name: 'Onboarding',
    updatedAt: '2026-12-18T09:20:00+08:00',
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
    sources: sourcesBy('mei-lin', [
      ['HR–IT onboarding chat', 'chat', '212 messages, Oct to Dec', given('mei-lin', 'raj-kumar'), used],
      ['Offer accepted: add to payroll', 'email', '1 thread, 4 emails', given('mei-lin'), used],
      ['Onboarding SOP v3', 'document', '6 pages', official, used],
      ['Sales manager voice note', 'audio', '2 min 14 s', given('arjun-rao'), used],
      ['IT ticket export', 'tickets', '140 rows, last 90 days', waiting('raj-kumar'), { inTasks: 'the IT ticket export' }],
    ]),
    companies: [{ id: 'techsupply', name: 'TechSupply', does: 'Delivers laptops' }],
    draft: { number: 3 },
    steps: [
      { id: 'offer-signed', name: 'Email HR: offer signed', team: 'Hiring manager' },
      { id: 'ask-it-laptop', name: 'Ask IT for laptop on WhatsApp', team: 'HR operations' },
      { id: 'chase-role', name: 'Chase role and approval', team: 'IT' },
      { id: 'set-up-laptop', name: 'Set up laptop and accounts', team: 'IT' },
      { id: 'email-salary', name: 'Email salary file to payroll', team: 'HR operations' },
      { id: 'add-to-payroll', name: 'Add to payroll', team: 'Payroll' },
      { id: 'plan-first-week', name: 'Plan first week', team: 'Hiring manager' },
    ],
    version: {
      number: 1,
      status: 'in_review',
      verifications: [
        { personId: 'mei-lin', steps: 2, at: '2026-12-17T11:00:00+08:00' },
        { personId: 'arjun-rao', steps: 2, at: '2026-12-17T16:00:00+08:00' },
        { personId: 'raj-kumar', steps: 2, at: '2026-12-18T09:20:00+08:00' },
      ],
      waitingOn: [{ personId: 'siti-rahman', steps: 1, due: { date: '2026-12-18' } }],
    },
  },
  {
    id: 'recruitment',
    name: 'Recruitment',
    updatedAt: '2026-12-18T08:30:00+08:00',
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
    sources: sourcesBy('arjun-rao', [
      ['Hiring guide', 'document', '12 pages', official, used],
      ['Job advert template', 'document', '2 pages', official, used],
      ['Interview scorecard', 'document', '1 page', official, used],
      ['Shortlisting chat', 'chat', '96 messages, Nov', given('arjun-rao', 'farah-aziz'), used],
      ['Interview booking emails', 'email', '3 threads, 14 emails', given('farah-aziz'), used],
      ['Rejection email template', 'email', '1 email', official, used],
      ['Coordinator voice note', 'audio', '3 min 40 s', given('farah-aziz'), used],
      ['Vacancy tracker', 'document', '38 rows', given('farah-aziz'), used],
      ['Careers page', 'screenshot', '1 image', official, used],
      ['HR–IT chat', 'chat', '54 messages, Dec', waiting('mei-lin'), { inTasks: 'your HR–IT chat' }],
    ]),
    draft: { number: 2 },
    questionsFor: [
      { personId: 'mei-lin', count: 2, pushBacks: 1, due: { date: '2026-12-19' } },
      { personId: 'arjun-rao', count: 2, pushBacks: 0, due: { date: '2026-12-19' } },
    ],
  },
  {
    id: 'payroll-changes',
    groupId: 'new-starters-sample',
    name: 'Payroll changes',
    updatedAt: '2026-12-16T14:00:00+08:00',
    area: 'Hire to retire',
    level: 'restricted',
    teams: [],
    viewersSeeEvidence: false,
    members: [{ personId: 'mei-lin', role: 'owner' }],
    accessRequests: [{ personId: 'priya-nair', role: 'viewer', due: { date: '2026-12-20' } }],
    sources: sourcesBy('mei-lin', [
      ['Payroll calendar', 'document', '2 pages', official],
      ['Month-end voice note', 'audio', '4 min 5 s', given('mei-lin'), { progress: 60 }],
      ['Emails from the payroll provider', 'email', '2 threads, 9 emails', { type: 'outside' }],
    ]),
  },
  {
    id: 'expense-claims',
    name: 'Expense claims',
    updatedAt: '2026-12-12T10:00:00+08:00',
    area: 'Record to report',
    level: 'open',
    teams: [],
    viewersSeeEvidence: false,
    members: [
      { personId: 'tan-wei-ling', role: 'owner', laneIds: ['finance'] },
      { personId: 'siti-rahman', role: 'verifier', laneIds: ['payroll'] },
      { personId: 'arjun-rao', role: 'verifier', laneIds: ['sales'] },
      { personId: 'daniel-ong', role: 'approver' },
      { personId: 'priya-nair', role: 'contributor' },
    ],
    sources: sourcesBy('priya-nair', [
      ['Expense policy', 'document', '8 pages', official, used],
      ['Claim form', 'document', '1 page', official, used],
      ['Late claims emails', 'email', '5 threads, 21 emails', given('priya-nair'), used],
      ['Payment run chat', 'chat', '60 messages, Nov', given('siti-rahman', 'priya-nair'), used],
      ['Sales claims voice note', 'audio', '1 min 50 s', given('arjun-rao'), used],
      ['Claims export', 'tickets', '210 rows, last 90 days', official, used],
    ]),
    draft: { number: 4 },
    steps: [
      { id: 'submit-receipts', name: 'Submit receipts', team: 'Sales' },
      { id: 'check-policy', name: 'Check against policy', team: 'Finance' },
      { id: 'pay-claim', name: 'Pay the claim', team: 'Payroll' },
    ],
    version: {
      number: 2,
      status: 'approved',
      verifications: [
        { personId: 'tan-wei-ling', steps: 1, at: '2026-12-10T10:00:00+08:00' },
        { personId: 'siti-rahman', steps: 1, at: '2026-12-10T15:00:00+08:00' },
        { personId: 'arjun-rao', steps: 1, at: '2026-12-11T09:00:00+08:00' },
      ],
      waitingOn: [],
    },
  },
  {
    id: 'supplier-onboarding',
    name: 'Supplier onboarding',
    updatedAt: '2026-12-10T11:00:00+08:00',
    area: 'Procure to pay',
    level: 'team',
    teams: ['Finance', 'Procurement'],
    viewersSeeEvidence: false,
    members: [
      { personId: 'omar-hassan', role: 'owner' },
      { personId: 'priya-nair', role: 'contributor' },
      { personId: 'mei-lin', role: 'viewer' },
    ],
    sources: sourcesBy('omar-hassan', [
      ['Supplier form', 'document', '3 pages', official, used],
      ['New supplier emails', 'email', '2 threads, 11 emails', given('omar-hassan'), used],
      ['Finance checks chat', 'chat', '40 messages, Nov', given('priya-nair'), used],
    ]),
    draft: { number: 1 },
    questionsFor: [
      { personId: 'priya-nair', count: 1, pushBacks: 0, due: { date: '2026-12-19' } },
      { personId: 'omar-hassan', count: 1, pushBacks: 0, due: { date: '2026-12-19' } },
    ],
  },
  {
    id: 'disciplinary-cases',
    groupId: 'people-cases-sample',
    name: 'Disciplinary cases',
    updatedAt: '2026-12-17T15:00:00+08:00',
    area: 'Hire to retire',
    level: 'restricted',
    teams: [],
    viewersSeeEvidence: false,
    members: [
      { personId: 'daniel-ong', role: 'owner', laneIds: ['hr'] },
      { personId: 'grace-lim', role: 'approver' },
    ],
    sources: sourcesBy('daniel-ong', [
      ['Conduct policy', 'document', '9 pages', official, used],
      ['Hearing checklist', 'document', '2 pages', given('grace-lim'), used],
    ]),
    draft: { number: 2 },
    version: {
      number: 1,
      status: 'approved',
      verifications: [{ personId: 'daniel-ong', steps: 1, at: '2026-12-02T10:00:00+08:00' }],
      waitingOn: [],
    },
  },
];

/** Newest first. */
export const ACTIVITY: ActivityRecord[] = [
  {
    id: 'a1',
    processId: 'onboarding',
    actor: 'Raj Kumar',
    text: 'verified 2 IT steps in Onboarding',
    at: '2026-12-18T09:20:00+08:00',
  },
  {
    id: 'a2',
    processId: 'recruitment',
    actor: 'The AI',
    text: 'drafted Recruitment draft 2 from 9 sources',
    at: '2026-12-18T08:30:00+08:00',
  },
  {
    id: 'a3',
    processId: 'onboarding',
    actor: 'Arjun Rao',
    text: 'commented on "Plan first week" in Onboarding',
    viewerText: 'commented on a step in Onboarding',
    comment: 'We also send a welcome pack',
    at: '2026-12-18T06:30:00+08:00',
  },
  {
    id: 'a4',
    processId: 'disciplinary-cases',
    actor: 'Grace Lim',
    text: 'approved Disciplinary cases version 1',
    at: '2026-12-17T15:00:00+08:00',
  },
  {
    id: 'a5',
    processId: 'onboarding',
    actor: 'Daniel Ong',
    text: 'was added as approver for Onboarding',
    at: '2026-12-17T10:00:00+08:00',
  },
  {
    id: 'a6',
    processId: 'expense-claims',
    actor: 'Daniel Ong',
    text: 'approved Expense claims version 2',
    at: '2026-12-12T10:00:00+08:00',
  },
];
