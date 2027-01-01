import type { PlainDraft } from './changes';
import type { DraftingView } from './drafting';
import type { QuotePart } from './privacy';
import type { QuestionsView } from './questions';
import type { SourceKind, SourceStatus } from './sources';

/** Who does the steps in one row of the map: a team, or an outside company. */
export type Row = { id: string; name: string; outside: boolean };
export type MapStep = {
  id: string;
  name: string;
  rowId: string;
  hasQuestion: boolean;
  evidence: Evidence[];
  confidence: Confidence;
  /** What people have told the AI about it. used: this draft was made with it. */
  answers: { text: string; by: string; at: string; used: boolean }[];
};
export type Evidence =
  | { state: 'shown'; sourceId: string; source: string; at?: string; quote: QuotePart[] }
  /** On hold, or someone said no. */
  | { state: 'not_usable'; sourceId: string; source: string }
  | { state: 'removed' };
export type Confidence = { level: 'normal' } | { level: 'low' | 'none'; why: string };
/** wait: what to write beside the arrow. waitDays: how long it takes, if known. */
export type Arrow = { from: string; to: string; wait?: string; waitDays?: number };
/** Steps are in the order the work happens. */
export type DraftMap = { number: number; rows: Row[]; steps: MapStep[]; arrows: Arrow[] };
export type DraftView =
  | { canSee: false }
  | { canSee: true; draft: null; drafting: DraftingView | null }
  | {
      canSee: true;
      draft: DraftMap;
      drafting: DraftingView | null;
      questions: QuestionsView;
      previous: PlainDraft | null;
      /** Set when the owner went back: this draft is a copy of that one. */
      copyOf: { number: number; by: string; at: string } | null;
      differences: Differences;
      limits: AiLimits;
      /** How many answers went into this draft. */
      answersUsed: number;
      /** null unless this person can go back to the previous draft. */
      goBack: GoBack | null;
    };

/** What the AI made this draft from, what it left out, and what to double-check. */
export type AiLimits = {
  /** Sources it read that can still be used. */
  read: { kind: SourceKind; count: number }[];
  notRead: { id: string; name: string; why: Exclude<SourceStatus, 'read'> }[];
  /** It read them, but they can't be used now. */
  lost: number;
  check: { id: string; name: string; why: string }[];
};

export type Difference = { step: { id: string; name: string }; guide: Evidence; people: Evidence };
/** Where the official guide and what people say disagree. hidden: a source behind it can't be used now. */
export type Differences = { shown: Difference[]; hidden: number };

export type GoBack =
  | { state: 'being_verified'; to: number; version: number }
  | { state: 'being_made'; to: number; makes: number }
  | {
      state: 'yes';
      to: number;
      makes: number;
      /** Open questions now, and how many of them come along. */
      open: number;
      coming: number;
      /** Set aside earlier, and open again after. */
      returning: number;
      /** Steps the older draft doesn't have, and how many open questions each one has. */
      aside: { name: string; count: number }[];
    };

export const isSlow = ({ waitDays = 0 }: Arrow) => waitDays >= 1;

export type Neighbour = { step: MapStep; row: Row; arrow: Arrow };

/** Everything the lines around a step say, for people who read it instead. */
export function around({ rows, steps, arrows }: DraftMap, id: string) {
  const at = (stepId: string) => steps.findIndex((s) => s.id === stepId);
  const other = (arrow: Arrow, stepId: string): Neighbour => {
    const step = steps[at(stepId)];
    return { step, row: rows.find((r) => r.id === step.rowId)!, arrow };
  };
  const into = arrows.filter((a) => a.to === id).map((a) => other(a, a.from));
  const out = arrows.filter((a) => a.from === id).map((a) => other(a, a.to));
  const earlier = (n: Neighbour) => at(n.step.id) < at(id);
  return {
    after: into.filter(earlier),
    /** Later steps that send work back here. */
    backFrom: into.filter((n) => !earlier(n)),
    // oxlint-disable-next-line unicorn/no-thenable -- a list, and never awaited
    then: out.filter((n) => at(n.step.id) > at(id)),
    /** Earlier steps, or itself when the step is repeated. */
    backTo: out.filter((n) => at(n.step.id) <= at(id)),
  };
}
