import type { Evidence } from './map';
import type { Colleague } from './sources';

/** company: is a company named in a source an outside company? Only the owner can say. */
export const KINDS = { gap: 'Gap', conflict: 'Conflict', pushback: 'Push back', company: 'Outside company?' } as const;
export type QuestionKind = keyof typeof KINDS;

export type OpenQuestion = {
  id: string;
  kind: QuestionKind;
  step: { id: string; name: string };
  ask: string;
  because: Evidence[];
  /** The name of the person it is for. */
  for: string;
  isMine: boolean;
  canAnswer: boolean;
  /** Who this person may ask instead. Empty if they can't pass it on. */
  canAsk: Colleague[];
  /** Only ever this person's own words. */
  unsent?: { text: string; saved: string };
};

export type AnsweredQuestion = {
  id: string;
  kind: QuestionKind;
  step: { id: string; name: string };
  /** null when it can't be shown, because a source behind it can't be used now. */
  ask: string | null;
  text: string;
  by: string;
  at: string;
  draft: number;
  canChange: boolean;
};

export type QuestionsView = { open: OpenQuestion[]; paused: number; answered: AnsweredQuestion[] };

export const MAX_ANSWER = 1000;
export const COMPANY_ANSWERS = {
  yes: "Yes, it's an outside company.",
  no: "No, it's one of our teams.",
} as const;

export type AnswerState = { values: { text: string }; errors: { text?: string } };
export type PassOnState = { values: { personId: string }; errors: { personId?: string } };
/** saved: when, in words. Missing if there was nothing to save it to. */
export type Saved = { saved?: string };
