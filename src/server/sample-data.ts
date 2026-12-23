import 'server-only';
import type { Label, Private } from '@/lib/privacy';
import type { Arrow, Row } from '@/lib/map';
import type { QuestionKind } from '@/lib/questions';
import type { Answer, SourceKind } from '@/lib/sources';
import type { AccessLevel, Role, VersionStatus } from '@/lib/types';
import type { NumbersKind, SavedProcess, SavedStep } from '@/lib/savings';
import type { Due } from '@/lib/when';

// Harbourline Services is made up, and so is everyone and everything in this file.

/** The sample data is frozen at this moment, so "Today" and "10 min ago" always make sense. */
export const SAMPLE_NOW_TEXT = '2026-12-18T09:30:00+08:00';
export const SAMPLE_NOW = new Date(SAMPLE_NOW_TEXT);

/** When someone who is asked now should have answered by. */
export const ASK_BY = { date: '2026-12-25' };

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
    | { type: 'people'; people: { personId: string; answer: Answer; due?: Due; covers?: Private[] }[] }
    /** Someone outside the company: on hold until a note says how they agreed. */
    | { type: 'outside'; note?: string; recordedBy?: string; covers?: Private[] }
    | { type: 'not_needed' };
  /** Turning speech into text, 0 to 100. */
  progress?: number;
  /** A draft has read it. */
  used?: boolean;
  /** Personal data in it. Missing means nobody has looked yet; empty means there is none. */
  found?: { hides: Private; text: string }[];
  /** A few lines, with a label wherever something is hidden. */
  excerpt?: ExcerptPart[][];
  /** What someone chose to let the AI see. */
  visible?: VisibleRecord[];
  /** What tasks call it, if not its name. */
  inTasks?: string;
};

export type StepRecord = {
  id: string;
  name: string;
  rowId: string;
  /** The words it came from. Up to 200 characters each. */
  evidence: { sourceId: string; quote: ExcerptPart[]; at?: string }[];
  /** The AI's own words, when it is less sure: why, and what to do. */
  doubt?: string;
};

export type QuestionRecord = {
  id: string;
  /** The draft it was asked about. */
  draft: number;
  stepId: string;
  kind: QuestionKind;
  ask: string;
  because: StepRecord['evidence'];
  forId: string;
  due: Due;
  /** For kind 'company': what to add if the answer is yes. */
  company?: {
    name: string;
    does: string;
    /** What it does in the process, for the next draft if the answer is yes. before and after are steps. */
    step?: { id: string; name: string; before: string; after: string; doubt: string };
  };
  /** What each person has typed but not sent. */
  unsent?: Record<string, { text: string; at: string }>;
  /** companyId: the outside company this answer added. */
  answer?: { by: string; at: string; text: string; companyId?: string };
};

export type ExcerptPart = string | { label: Label };
export type VisibleRecord = { id: string; what: Private; by: string; reason: string };

export type CompanyRecord = { id: string; name: string; does: string };

export type DraftRecord = {
  number: number;
  rows: Row[];
  steps: StepRecord[];
  arrows: Arrow[];
  /** Where the official guide and what people say disagree. One quote each. */
  differences?: { stepId: string; guide: StepRecord['evidence'][number]; people: StepRecord['evidence'][number] }[];
  /** Set when the owner went back to an earlier draft. */
  copyOf?: { number: number; by: string; at: string };
  /** The ids of the sources it was made from. */
  readBy: string[];
  /** The answers it was made with, as they were then. People can change theirs after the owner goes back. */
  uses: UsedAnswer[];
};
export type UsedAnswer = { questionId: string; stepId: string; by: string; at: string; text: string };
/** A draft being made, or one that failed. */
export type DraftingRecord = {
  id: string;
  makes: number;
  /** Real time in milliseconds, unlike the dates in the sample. */
  startedAt: number;
  /** Source ids, in the order they are read. */
  reads: string[];
  /** The ids of the answered questions that go into it. */
  answers: string[];
  willFail: boolean;
};
/** by: a person's id. steps: by the step's id, including steps that aren't on the map now. */
export type SavingsRecord = { process?: SavedProcess; steps: Record<string, SavedStep> };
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
  /** Rows keep their own names, so removing a company later leaves the draft as it was. */
  draft?: DraftRecord;
  /** Oldest first. None is ever deleted. */
  earlierDrafts?: DraftRecord[];
  /** What the AI asked about this draft and earlier ones. */
  questions?: QuestionRecord[];
  drafting?: DraftingRecord;
  /** What the simulated AI makes from the sources, for a process without a draft. */
  firstDraft?: Pick<DraftRecord, 'rows' | 'steps' | 'arrows'> & { questions: QuestionRecord[] };
  /** What people put in about time, cost and errors. Beside the drafts, so a new draft or version keeps them. */
  savings?: SavingsRecord;
  accessRequests?: { personId: string; role: Role; due: Due }[];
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
  /** Only for people who can see the process's sources. */
  evidenceOnly?: boolean;
  /** Never for viewers, whatever they may see. */
  workersOnly?: boolean;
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

/** `{NAME}` and the like in a line become labels. */
const parts = (line: string): ExcerptPart[] =>
  line
    .split(/(\{[A-Z]+\})/)
    .filter(Boolean)
    .map((part) => (part[0] === '{' ? { label: part.slice(1, -1) as Label } : part));

type Quoted = [sourceId: string, quote: string, at?: string];
const quotes = (list: Quoted[]) => list.map(([sourceId, quote, at]) => ({ sourceId, quote: parts(quote), at }));
type Asking = [stepId: string, kind: QuestionKind, forId: string, ask: string, because: Quoted[], rest?: Partial<QuestionRecord>];
const asking = (draft: number, date: string, list: Asking[]): QuestionRecord[] =>
  list.map(([stepId, kind, forId, ask, because, rest], i) => ({
    id: `q${i + 1}`,
    draft,
    stepId,
    kind,
    forId,
    ask,
    because: quotes(because),
    due: { date },
    ...rest,
  }));

const numbersBy = (
  by: string,
  at: string,
  how: NumbersKind,
  [minutes, wrongIn100, minutesToFix, fees]: number[],
  whatIf?: SavedStep['whatIf'],
): SavedStep => ({ today: { minutes, wrongIn100, minutesToFix, fees }, whatIf, how, by, at, rev: 'sample' });

const draftOf = (
  number: number,
  rows: [id: string, name: string, outside?: 'outside'][],
  steps: [
    id: string,
    name: string,
    rowId: string,
    evidence: Quoted[],
    doubt?: string,
  ][],
  arrows: [from: string, to: string, wait?: string, waitDays?: number][],
  differences: [stepId: string, guide: Quoted, people: Quoted][] = [],
): DraftRecord => ({
  number,
  rows: rows.map(([id, name, outside]) => ({ id, name, outside: Boolean(outside) })),
  steps: steps.map(([id, name, rowId, evidence, doubt]) => ({
    id,
    name,
    rowId,
    evidence: quotes(evidence),
    doubt,
  })),
  arrows: arrows.map(([from, to, wait, waitDays]) => ({ from, to, wait, waitDays })),
  differences: differences.map(([stepId, guide, people]) => ({
    stepId,
    guide: quotes([guide])[0],
    people: quotes([people])[0],
  })),
  // Both are filled in below, from the sources and the questions.
  readBy: [],
  uses: [],
});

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

type Found = Partial<Record<Private, string>>;
const checked = (found: Found, ...lines: string[]): Partial<SourceRecord> => ({
  found: Object.entries(found).map(([hides, text]) => ({ hides: hides as Private, text })),
  excerpt: lines.map(parts),
});
const used = (found: Found, ...lines: string[]) => ({ used: true, ...checked(found, ...lines) });

const SAMPLE: ProcessRecord[] = [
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
      [
        'HR–IT onboarding chat', 'chat', '212 messages, Oct to Dec', given('mei-lin', 'raj-kumar'),
        used(
          { names: '1 name', contact: '3 phone numbers' },
          '[02/12 09:14] Mei (HR): Hi Raj, new joiner {NAME} starts Monday, sales team. Laptop pls',
          '[02/12 11:40] Raj (IT): Which role? Need role to set access',
          '[03/12 16:05] Raj (IT): Still no form. Call me on {PHONE}',
        ),
      ],
      [
        'Offer accepted: add to payroll', 'email', '1 thread, 4 emails', given('mei-lin'),
        used(
          { pay: 'Salary and bank details' },
          'Mei (HR) to Siti (Payroll): Offer accepted, please add to payroll.',
          'Monthly salary {SALARY}, paid to {BANK}.',
        ),
      ],
      [
        'Onboarding SOP v3', 'document', '6 pages', official,
        used(
          {},
          '3.2 The hiring manager sends the new starter form to IT five working days before the first day.',
        ),
      ],
      [
        'Sales manager voice note', 'audio', '2 min 14 s', given('arjun-rao'),
        used(
          { names: '1 name' },
          'I only hear about the laptop when {NAME} is already sitting at the desk.',
        ),
      ],
      ['IT ticket export', 'tickets', '140 rows, last 90 days', waiting('raj-kumar'), { inTasks: 'the IT ticket export' }],
    ]),
    companies: [{ id: 'techsupply', name: 'TechSupply', does: 'Delivers laptops' }],
    savings: {
      process: {
        timesAMonth: 25, hourlyCost: 45, setupCost: 6000, monthlyCost: 120,
        by: 'mei-lin', at: '2026-12-17T10:00:00+08:00', rev: 'sample',
      },
      // Nobody has put in "Plan first week" yet.
      steps: {
        'offer-signed': numbersBy('mei-lin', '2026-12-17T10:00:00+08:00', 'guess', [10, 0, 0, 0]),
        'ask-it-laptop': numbersBy('mei-lin', '2026-12-17T10:00:00+08:00', 'measured', [12, 12, 20, 0]),
        'chase-role': numbersBy('farah-aziz', '2026-12-16T15:00:00+08:00', 'guess', [40, 4, 20, 0]),
        'deliver-laptop': numbersBy('mei-lin', '2026-12-17T10:00:00+08:00', 'measured', [0, 0, 0, 35]),
        'set-up-laptop': numbersBy('farah-aziz', '2026-12-16T15:00:00+08:00', 'guess', [40, 12, 45, 0]),
        'email-salary': numbersBy('mei-lin', '2026-12-17T10:00:00+08:00', 'measured', [15, 16, 25, 0], {
          minutes: 3,
          wrongIn100: 2,
        }),
        'add-to-payroll': numbersBy('mei-lin', '2026-12-17T10:00:00+08:00', 'measured', [12, 10, 25, 0]),
      },
    },
    earlierDrafts: [
      draftOf(
        2,
        [
          ['hiring-manager', 'Hiring manager'],
          ['hr-operations', 'HR operations'],
          ['it', 'IT'],
          ['payroll', 'Payroll'],
        ],
        [
          [
            'offer-signed', 'Email HR: offer signed', 'hiring-manager',
            [
              ['s2', 'Arjun emailed me the signed offer this morning.', '1 Dec'],
              ['s4', 'Once they sign, I email HR the same day.', 'at 0:21'],
            ],
          ],
          [
            'ask-it-laptop', 'Ask IT for laptop on WhatsApp', 'hr-operations',
            [
              ['s1', 'Hi Raj, new joiner {NAME} starts Monday, sales team. Laptop pls', '2 Dec, 09:14'],
            ],
          ],
          [
            'chase-role', 'Chase role and approval', 'it',
            [
              ['s1', 'Which role? Need role to set access', '2 Dec, 11:40'],
              ['s1', "can't create accounts without manager approval", '3 Dec, 16:06'],
            ],
          ],
          [
            'set-up-laptop', 'Set up laptop and accounts', 'it',
            [
              ['s1', 'Laptop is here. Accounts done, {NAME} can log in on Monday', '5 Dec, 18:30'],
            ],
          ],
          [
            'email-salary', 'Email salary file to payroll', 'hr-operations',
            [
              ['s2', "Salary details in the attached spreadsheet, for this week's file.", '2 Dec'],
            ],
          ],
          [
            'add-to-payroll', 'Add to payroll', 'payroll',
            [
              ['s2', 'Monthly salary {SALARY}, paid to {BANK}.', '2 Dec'],
            ],
          ],
          [
            'plan-first-week', 'Plan first week', 'hiring-manager',
            [
              ['s4', 'I plan their first week myself, usually a few days before.', 'at 1:48'],
            ],
            'It rests on one voice note. Ask another manager to check it.',
          ],
        ],
        [
          ['offer-signed', 'ask-it-laptop'],
          ['offer-signed', 'plan-first-week'],
          ['ask-it-laptop', 'chase-role', '2 days', 2],
          ['chase-role', 'set-up-laptop'],
          ['ask-it-laptop', 'email-salary'],
          ['email-salary', 'add-to-payroll', 'weekly file'],
        ],
      ),
    ],
    draft: draftOf(
      3,
      [
        ['hiring-manager', 'Hiring manager'],
        ['hr-operations', 'HR operations'],
        ['it', 'IT'],
        ['techsupply', 'TechSupply', 'outside'],
        ['payroll', 'Payroll'],
      ],
      [
        [
          'offer-signed', 'Email HR: offer signed', 'hiring-manager',
          [
            ['s2', 'Arjun emailed me the signed offer this morning.', '1 Dec'],
            ['s4', 'Once they sign, I email HR the same day.', 'at 0:21'],
          ],
        ],
        [
          'ask-it-laptop', 'Ask IT for laptop on WhatsApp', 'hr-operations',
          [
            ['s1', 'Hi Raj, new joiner {NAME} starts Monday, sales team. Laptop pls', '2 Dec, 09:14'],
          ],
        ],
        [
          'chase-role', 'Chase role and approval', 'it',
          [
            ['s1', 'Which role? Need role to set access', '2 Dec, 11:40'],
            ['s1', "can't create accounts without manager approval", '3 Dec, 16:06'],
          ],
        ],
        [
          'deliver-laptop', 'Deliver laptop', 'techsupply',
          [
            ['s1', 'TechSupply says three working days from the order.', '4 Dec, 10:21'],
          ],
        ],
        [
          'set-up-laptop', 'Set up laptop and accounts', 'it',
          [
            ['s1', 'Laptop is here. Accounts done, {NAME} can log in on Monday', '5 Dec, 18:30'],
          ],
        ],
        [
          'email-salary', 'Email salary file to payroll', 'hr-operations',
          [
            ['s2', "Salary details in the attached spreadsheet, for this week's file.", '2 Dec'],
          ],
        ],
        [
          'add-to-payroll', 'Add to payroll', 'payroll',
          [
            ['s2', 'Monthly salary {SALARY}, paid to {BANK}.', '2 Dec'],
          ],
        ],
        [
          'plan-first-week', 'Plan first week', 'hiring-manager',
          [
            ['s4', 'I plan their first week myself, usually a few days before.', 'at 1:48'],
          ],
          'It rests on one voice note. Ask another manager to check it.',
        ],
      ],
      [
        ['offer-signed', 'ask-it-laptop'],
        ['offer-signed', 'plan-first-week'],
        ['ask-it-laptop', 'chase-role', '2 days', 2],
        ['chase-role', 'deliver-laptop'],
        ['deliver-laptop', 'set-up-laptop', '3 days', 3],
        ['ask-it-laptop', 'email-salary'],
        ['email-salary', 'add-to-payroll', 'weekly file'],
      ],
      [
        [
          'ask-it-laptop',
          ['s3', 'The hiring manager sends the new starter form to IT five working days before the first day.', 'section 3.2'],
          ['s1', 'Hi Raj, new joiner {NAME} starts Monday, sales team. Laptop pls', '2 Dec, 09:14'],
        ],
        [
          'email-salary',
          ['s3', 'Payroll reads new joiners from the HRIS.', 'section 5'],
          ['s2', "Salary details in the attached spreadsheet, for this week's file.", '2 Dec'],
        ],
      ],
    ),
    questions: asking(2, '2026-12-16', [
      [
        'email-salary', 'pushback', 'siti-rahman',
        "You said HR creates the HRIS record after the start date. Then payroll can't read from it for the first pay run. Does payroll always run from the emailed spreadsheet for new joiners?",
        [
          ['s2', "Salary details in the attached spreadsheet, for this week's file.", '2 Dec'],
          ['s3', 'Payroll reads new joiners from the HRIS.', 'section 5'],
        ],
        {
          answer: {
            by: 'siti-rahman',
            at: '2026-12-16T10:00:00+08:00',
            text: 'Yes, for the first month. After that payroll uses the HRIS.',
          },
        },
      ],
      [
        'ask-it-laptop', 'gap', 'raj-kumar',
        'Who decides which accounts a new joiner gets: the hiring manager, IT or a role template?',
        [['s1', "can't create accounts without manager approval", '3 Dec, 16:06']],
        {
          answer: {
            by: 'raj-kumar',
            at: '2026-12-16T14:00:00+08:00',
            text: "The manager tells us the role. We follow that role's list.",
          },
        },
      ],
    ]),
    version: {
      number: 1,
      status: 'in_review',
      verifications: [
        { personId: 'mei-lin', steps: 2, at: '2026-12-17T11:00:00+08:00' },
        { personId: 'arjun-rao', steps: 2, at: '2026-12-17T16:00:00+08:00' },
        // Two IT steps, and TechSupply's, because they have no login and he works with them.
        { personId: 'raj-kumar', steps: 3, at: '2026-12-18T09:20:00+08:00' },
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
      [
        'Hiring guide', 'document', '12 pages', official,
        used(
          {},
          'Agree the role and the budget before the advert goes out.',
        ),
      ],
      [
        'Job advert template', 'document', '2 pages', official,
        used(
          {},
          'What you will do, who you will work with, and how to apply.',
        ),
      ],
      [
        'Interview scorecard', 'document', '1 page', official,
        used(
          {},
          'Score each answer from 1 to 5, and write one example.',
        ),
      ],
      [
        'Shortlisting chat', 'chat', '96 messages, Nov', given('arjun-rao', 'farah-aziz'),
        used(
          { names: '6 names' },
          'Farah (Talent): {NAME} looks strong, but asked about start date twice.',
        ),
      ],
      [
        'Interview booking emails', 'email', '3 threads, 14 emails', given('farah-aziz'),
        used(
          { names: '4 names', contact: '4 email addresses' },
          'Farah (Talent) to {NAME}, {EMAIL}: Could you do Tuesday at ten?',
        ),
      ],
      [
        'Rejection email template', 'email', '1 email', official,
        used(
          {},
          'Thank you for your time. We have chosen someone else for this role.',
        ),
      ],
      [
        'Coordinator voice note', 'audio', '3 min 40 s', given('farah-aziz'),
        used(
          { names: '2 names' },
          'I chased the panel three times before {NAME} got a slot.',
        ),
      ],
      [
        'Vacancy tracker', 'document', '38 rows', given('farah-aziz'),
        used(
          {},
          'Sales executive, open since October, two on the shortlist.',
        ),
      ],
      [
        'Careers page', 'screenshot', '1 image', official,
        used(
          { contact: '1 email address' },
          'Questions? Write to {EMAIL}.',
        ),
      ],
      ['HR–IT chat', 'chat', '54 messages, Dec', waiting('mei-lin'), { inTasks: 'your HR–IT chat' }],
    ]),
    earlierDrafts: [
      draftOf(
        1,
        [
          ['hiring-manager', 'Hiring manager'],
          ['hr-operations', 'HR operations'],
          ['talent', 'Talent'],
        ],
        [
          [
            'ask-for-role', 'Ask to fill a role', 'hiring-manager',
            [
              ['s1', 'The manager asks HR to open the role.', 'section 1'],
              ['s8', 'Sales executive, open since October, two on the shortlist.', 'row 12'],
            ],
          ],
          [
            'agree-budget', 'Agree the role and budget', 'hr-operations',
            [
              ['s1', 'Agree the role and the budget before the advert goes out.', 'section 2'],
            ],
          ],
          [
            'post-advert', 'Post the advert', 'talent',
            [
              ['s2', 'What you will do, who you will work with, and how to apply.', 'page 1'],
              ['s9', 'Questions? Write to {EMAIL}.'],
            ],
          ],
          [
            'shortlist', 'Shortlist people', 'talent',
            [
              ['s4', '{NAME} looks strong, but asked about start date twice.', '12 Nov, 15:20'],
            ],
          ],
          [
            'book-interviews', 'Book interviews', 'hr-operations',
            [
              ['s5', 'Could you do Tuesday at ten?', '18 Nov'],
              ['s7', 'I ask the panel for times first, then I write to {NAME}.', 'at 0:50'],
            ],
          ],
          [
            'interview', 'Interview and score', 'hiring-manager',
            [
              ['s3', 'Score each answer from 1 to 5, and write one example.', 'page 1'],
            ],
          ],
          [
            'make-offer', 'Make the offer', 'hr-operations',
            [
              ['s1', 'HR sends the offer once the manager has chosen.', 'section 5'],
            ],
            'It rests on one line in a guide. Ask HR operations to check it.',
          ],
          [
            'say-no', 'Send the rejection email', 'talent',
            [
              ['s6', 'Thank you for your time. We have chosen someone else for this role.'],
            ],
          ],
        ],
        [
          ['ask-for-role', 'agree-budget'],
          ['agree-budget', 'post-advert', '2 days', 2],
          ['post-advert', 'shortlist'],
          ['shortlist', 'book-interviews'],
          ['book-interviews', 'interview', '3 days', 3],
          ['interview', 'make-offer'],
          ['interview', 'say-no'],
        ],
      ),
    ],
    draft: draftOf(
      2,
      [
        ['hiring-manager', 'Hiring manager'],
        ['hr-operations', 'HR operations'],
        ['talent', 'Talent'],
      ],
      [
        [
          'ask-for-role', 'Ask to fill a role', 'hiring-manager',
          [
            ['s1', 'The manager asks HR to open the role.', 'section 1'],
            ['s8', 'Sales executive, open since October, two on the shortlist.', 'row 12'],
          ],
        ],
        [
          'agree-budget', 'Agree the role and budget', 'hr-operations',
          [
            ['s1', 'Agree the role and the budget before the advert goes out.', 'section 2'],
          ],
        ],
        [
          'post-advert', 'Post the advert', 'talent',
          [
            ['s2', 'What you will do, who you will work with, and how to apply.', 'page 1'],
            ['s9', 'Questions? Write to {EMAIL}.'],
          ],
        ],
        [
          'shortlist', 'Shortlist people', 'talent',
          [
            ['s4', '{NAME} looks strong, but asked about start date twice.', '12 Nov, 15:20'],
          ],
        ],
        [
          'check-shortlist', 'Check the shortlist', 'hiring-manager',
          [
            ['s4', 'Two of these are too junior. Can you send me three more?', '13 Nov, 09:05'],
          ],
        ],
        [
          'book-interviews', 'Book interviews', 'talent',
          [
            ['s5', 'Could you do Tuesday at ten?', '18 Nov'],
            ['s7', 'I ask the panel for times first, then I write to {NAME}.', 'at 0:50'],
          ],
        ],
        [
          'interview', 'Interview and score', 'hiring-manager',
          [
            ['s3', 'Score each answer from 1 to 5, and write one example.', 'page 1'],
          ],
        ],
        [
          'make-offer', 'Make the offer', 'hr-operations',
          [
            ['s1', 'HR sends the offer once the manager has chosen.', 'section 5'],
          ],
          'It rests on one line in a guide. Ask HR operations to check it.',
        ],
        [
          'say-no', 'Send the rejection email', 'talent',
          [
            ['s6', 'Thank you for your time. We have chosen someone else for this role.'],
          ],
        ],
      ],
      [
        ['ask-for-role', 'agree-budget'],
        ['agree-budget', 'post-advert', '1 week', 7],
        ['post-advert', 'shortlist'],
        ['shortlist', 'check-shortlist'],
        ['check-shortlist', 'shortlist'],
        ['check-shortlist', 'book-interviews'],
        ['book-interviews', 'interview', '3 days', 3],
        ['interview', 'make-offer'],
        ['interview', 'say-no'],
      ],
      [
        [
          'agree-budget',
          ['s1', 'Agree the role and the budget before the advert goes out.', 'section 2'],
          ['s8', 'Finance analyst, advert live, budget to be agreed.', 'row 21'],
        ],
      ],
    ),
    questions: asking(2, '2026-12-19', [
      [
        'agree-budget', 'pushback', 'mei-lin',
        'The guide says the budget is agreed before the advert goes out. The tracker shows a role advertised before it had one. Which one really happens?',
        [
          ['s1', 'Agree the role and the budget before the advert goes out.', 'section 2'],
          ['s8', 'Finance analyst, advert live, budget to be agreed.', 'row 21'],
        ],
      ],
      [
        'make-offer', 'gap', 'mei-lin',
        'Who decides the salary in the offer: the hiring manager or HR operations?',
        [['s1', 'HR sends the offer once the manager has chosen.', 'section 5']],
      ],
      [
        'check-shortlist', 'gap', 'arjun-rao',
        'What happens when the manager turns down the whole shortlist: is the advert posted again, or does Talent search further?',
        [['s4', 'Two of these are too junior. Can you send me three more?', '13 Nov, 09:05']],
      ],
      [
        'interview', 'company', 'arjun-rao',
        'Your emails mention TalentCheck sending test scores before the interview. Is it an outside company?',
        [['s5', 'TalentCheck sends the test score the day before.', '19 Nov']],
        {
          company: {
            name: 'TalentCheck',
            does: 'Tests people before the interview',
            step: {
              id: 'send-score',
              name: 'Send the test score',
              after: 'book-interviews',
              before: 'interview',
              doubt: "It rests on one email, which doesn't say when the test is booked. Ask Farah Aziz to check it.",
            },
          },
        },
      ],
    ]),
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
      ['Payroll calendar', 'document', '2 pages', official, checked({}, 'Changes close on the 20th. Pay day is the 28th.')],
      ['Month-end voice note', 'audio', '4 min 5 s', given('mei-lin'), { progress: 60 }],
      ['Emails from the payroll provider', 'email', '2 threads, 9 emails', { type: 'outside' }],
    ]),
    firstDraft: {
      ...draftOf(
        1,
        [['payroll', 'Payroll']],
        [
          [
            'close-changes', 'Close the changes', 'payroll',
            [['s1', 'Changes close on the 20th.', 'page 1']],
            'It rests on one calendar. Ask Payroll to check it.',
          ],
          [
            'pay-people', 'Pay people', 'payroll',
            [['s1', 'Pay day is the 28th.', 'page 1']],
            'It rests on one calendar. Ask Payroll to check it.',
          ],
        ],
        [['close-changes', 'pay-people', '8 days', 8]],
      ),
      questions: asking(1, '2026-12-25', [
        [
          'close-changes', 'gap', 'mei-lin',
          'How do changes reach Payroll before the 20th: by email, on a form or some other way?',
          [['s1', 'Changes close on the 20th.', 'page 1']],
        ],
      ]),
    },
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
      [
        'Expense policy', 'document', '8 pages', official,
        used(
          {},
          'Claims above the limit need a manager before Finance.',
        ),
      ],
      [
        'Claim form', 'document', '1 page', official,
        used(
          {},
          'Date, amount, reason, receipt attached yes or no.',
        ),
      ],
      [
        'Late claims emails', 'email', '5 threads, 21 emails', given('priya-nair'),
        used(
          { pay: 'Bank details' },
          'Priya (Finance): Third reminder. Please confirm the account {BANK}.',
        ),
      ],
      [
        'Payment run chat', 'chat', '60 messages, Nov', given('siti-rahman', 'priya-nair'),
        used(
          { pay: 'Bank details' },
          'Siti (Payroll): Two claims bounced, the account {BANK} is closed.',
        ),
      ],
      [
        'Sales claims voice note', 'audio', '1 min 50 s', given('arjun-rao'),
        used(
          {},
          'I keep receipts in the car and do them all at month end.',
        ),
      ],
      [
        'Claims export', 'tickets', '210 rows, last 90 days', official,
        used(
          {},
          'Claim, submitted, approved, paid, days taken.',
        ),
      ],
    ]),
    draft: draftOf(
      4,
      [
        ['sales', 'Sales'],
        ['finance', 'Finance'],
        ['payroll', 'Payroll'],
      ],
      [
        [
          'submit-receipts', 'Submit receipts', 'sales',
          [
            ['s5', 'I keep receipts in the car and do them all at month end.', 'at 0:12'],
            ['s2', 'Date, amount, reason, receipt attached yes or no.', 'page 1'],
          ],
        ],
        [
          'check-policy', 'Check against policy', 'finance',
          [
            ['s1', 'Claims above the limit need a manager before Finance.', 'section 4'],
          ],
        ],
        [
          'pay-claim', 'Pay the claim', 'payroll',
          [
            ['s4', 'Claims approved by Wednesday go in the Friday run.', '6 Nov, 10:02'],
            ['s6', 'Claim, submitted, approved, paid, days taken.', 'headings'],
          ],
        ],
      ],
      [
        ['submit-receipts', 'check-policy'],
        ['check-policy', 'pay-claim', 'weekly run'],
      ],
    ),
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
      [
        'Supplier form', 'document', '3 pages', official,
        used(
          {},
          'Company name, what they supply, who asked for them.',
        ),
      ],
      [
        'New supplier emails', 'email', '2 threads, 11 emails', given('omar-hassan'),
        used(
          { names: '3 names', pay: 'Bank details', contact: '3 phone numbers' },
          'Omar (Procurement) to {NAME}, {PHONE}: Please send the account {BANK} on headed paper.',
        ),
      ],
      [
        'Finance checks chat', 'chat', '40 messages, Nov', given('priya-nair'),
        used(
          {},
          'Priya (Finance): I still check every new supplier by hand.',
        ),
      ],
    ]),
    draft: draftOf(
      1,
      [
        ['asking-team', 'Team that asks'],
        ['procurement', 'Procurement'],
        ['finance', 'Finance'],
      ],
      [
        [
          'ask-for-supplier', 'Ask for a new supplier', 'asking-team',
          [
            ['s1', 'Company name, what they supply, who asked for them.', 'page 1'],
          ],
          'It rests on one line in a form. Ask a team that buys things to check it.',
        ],
        [
          'send-form', 'Send the supplier form', 'procurement',
          [
            ['s2', 'Please fill in the attached form and send it back to me.', '3 Nov'],
          ],
        ],
        [
          'get-bank-details', 'Get bank details on headed paper', 'procurement',
          [
            ['s2', 'Please send the account {BANK} on headed paper.', '7 Nov'],
          ],
        ],
        [
          'check-supplier', 'Check the supplier by hand', 'finance',
          [
            ['s3', 'I still check every new supplier by hand.', '10 Nov, 14:30'],
          ],
        ],
        [
          'add-supplier', 'Add the supplier for payment', 'finance',
          [
            ['s3', 'Checked. Adding them for payment now.', '11 Nov, 09:45'],
          ],
        ],
      ],
      [
        ['ask-for-supplier', 'send-form'],
        ['send-form', 'get-bank-details', '4 days', 4],
        ['get-bank-details', 'check-supplier'],
        ['check-supplier', 'add-supplier'],
      ],
    ),
    questions: asking(1, '2026-12-19', [
      [
        'check-supplier', 'gap', 'priya-nair',
        "What do you check by hand that the supplier form doesn't cover?",
        [['s3', 'I still check every new supplier by hand.', '10 Nov, 14:30']],
      ],
      [
        'get-bank-details', 'gap', 'omar-hassan',
        'What happens when a supplier sends their bank details without headed paper?',
        [['s2', 'Please send the account {BANK} on headed paper.', '7 Nov']],
      ],
    ]),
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
      [
        'Conduct policy', 'document', '9 pages', official,
        used(
          {},
          'Every concern gets a named person and a date.',
        ),
      ],
      [
        'Hearing checklist', 'document', '2 pages', given('grace-lim'),
        used(
          { names: '1 name' },
          'Tell {NAME} the date in writing.',
        ),
      ],
    ]),
    draft: draftOf(
      2,
      [
        ['hr', 'HR'],
      ],
      [
        [
          'write-concern', 'Write down the concern', 'hr',
          [
            ['s1', 'The manager writes down the concern and sends it to HR.', 'section 2'],
          ],
        ],
        [
          'name-person', 'Name a person and a date', 'hr',
          [
            ['s1', 'Every concern gets a named person and a date.', 'section 3'],
          ],
        ],
        [
          'hold-hearing', 'Hold the hearing', 'hr',
          [
            ['s2', 'Tell {NAME} the date in writing.', 'item 1'],
          ],
        ],
      ],
      [
        ['write-concern', 'name-person'],
        ['name-person', 'hold-hearing', '5 days', 5],
      ],
    ),
    version: {
      number: 1,
      status: 'approved',
      verifications: [{ personId: 'daniel-ong', steps: 3, at: '2026-12-02T10:00:00+08:00' }],
      waitingOn: [],
    },
  },
];

/** Only for a question with an answer. */
export const usedAnswer = ({ id, stepId, answer }: QuestionRecord): UsedAnswer => {
  const { by, at, text } = answer!;
  return { questionId: id, stepId, by, at, text };
};

/** Every sample draft read the sources that are marked as used, and used the answers about earlier drafts. */
export const PROCESSES: ProcessRecord[] = SAMPLE.map((p) => {
  const readBy = p.sources.filter((s) => s.used).map((s) => s.id);
  const filled = (d: DraftRecord): DraftRecord => ({
    ...d,
    readBy,
    uses: (p.questions ?? []).flatMap((q) => (q.answer && q.draft < d.number ? [usedAnswer(q)] : [])),
  });
  return {
    ...p,
    ...(p.draft && { draft: filled(p.draft) }),
    ...(p.earlierDrafts && { earlierDrafts: p.earlierDrafts.map(filled) }),
  };
});

/** Newest first. */
export const ACTIVITY: ActivityRecord[] = [
  {
    id: 'a1',
    processId: 'onboarding',
    actor: 'Raj Kumar',
    text: 'verified 3 steps in Onboarding',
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
