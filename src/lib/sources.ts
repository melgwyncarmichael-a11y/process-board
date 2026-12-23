import type { DraftingView } from './drafting';
import { MAX_NAME } from './new-process';
import type { Private, QuotePart } from './privacy';

/** In the order people choose from. */
export const KINDS = {
  chat: 'Chat',
  email: 'Email',
  document: 'Document',
  screenshot: 'Screenshot',
  audio: 'Audio',
  tickets: 'Tickets',
} as const;
export type SourceKind = keyof typeof KINDS;
export const isKind = (value: unknown): value is SourceKind => typeof value === 'string' && Object.hasOwn(KINDS, value);

/** ready: allowed, but not read yet. read: a draft has used it. */
export type SourceStatus = 'read' | 'ready' | 'transcribing' | 'on_hold' | 'refused';
export type Answer = 'waiting' | 'given' | 'refused';

export const WHOSE = ['mine', 'colleagues', 'outside', 'nobody'] as const;
export type Whose = (typeof WHOSE)[number];

export type SourceRow = {
  id: string;
  name: string;
  kind: SourceKind;
  size: string;
  consent: string;
  /** How someone outside the company agreed. */
  note?: string;
  status: SourceStatus;
  progress?: number;
  /** This person was asked, and has answered. */
  canChangeAnswer: boolean;
  canRecordPermission: boolean;
  /** Remove it, or change what the AI sees in it. */
  canManage: boolean;
  /** The draft that used it. */
  usedBy?: number;
  /** How many steps in that draft quote it. */
  usedInSteps: number;
  /** Unanswered questions about the latest draft that rest on it. They go if it is removed. */
  openQuestions: number;
  /** Personal data in it, in words: what is hidden, and what the AI can see. */
  personal: { hidden: string; visible?: string };
  /** What the AI would see, line by line, while everyone agrees. Hidden words are only ever a label. */
  preview?: QuotePart[][];
  /** For each thing the AI can see: who chose that, and why. */
  visible: Partial<Record<Private, Shown>>;
  visibleKey: string;
  /** Turning something off would mean asking someone again. */
  asksAgain: boolean;
};

export type Shown = { by: string; reason: string };

/** A source with this person's words in it. */
export type Asked = {
  id: string;
  name: string;
  addedBy: string;
  /** A yes that no longer covers everything the AI can see counts as waiting. */
  answer: Answer;
  /** They said yes before that. */
  before: boolean;
  shows: (Shown & { label: string; isNew: boolean })[];
  hidden: string;
  /** Sent back with the answer, so a yes only counts for what was on the page. */
  visible: string;
};
export type Company = { id: string; name: string; does: string };
export type Colleague = { id: string; label: string };

export type SourcesView = {
  total: number;
  /** null when this person may know how many sources there are, but not what they are. */
  rows: SourceRow[] | null;
  companies: Company[] | null;
  /** Everyone sees the sources they were asked about, whatever else they can see. */
  asked: Asked[];
  canAdd: boolean;
  /** Who can be asked for consent. Empty unless this person can add sources. */
  colleagues: Colleague[];
  hasDraft: boolean;
  drafting: DraftingView | null;
};

/** What the browser sends about a source. Never what's inside it. */
export type NewSource = {
  name: string;
  kind: SourceKind;
  /** Files have a size; pasted text has a number of words. */
  bytes?: number;
  words?: number;
  whose: Whose | '';
  people: string[];
};
export type SourceProblem = { field: 'file' | 'whose' | 'people'; text: string };
export type AddResult = { errors: Record<number, SourceProblem> };

export type CompanyState = {
  values: { name: string; does: string };
  errors: { name?: string; does?: string };
  /** The company that was just added. */
  added?: string;
};
export type PermissionState = { values: { note: string }; errors: { note?: string } };

export const MAX_FILES = 20;
export const MAX_BYTES = 50_000_000;
export const MAX_FILE_NAME = 200;
export const MAX_NOTE = 200;
export const MAX_DOES = 120;
export { MAX_NAME };

export const TOO_MANY = `You can add ${MAX_FILES} files at a time. Add these first, then the rest.`;
export const FOLDER = 'This is a folder. Add the files inside it instead.';

const TYPES: Partial<Record<SourceKind, string>> = {
  chat: 'zip txt',
  email: 'eml msg',
  document: 'pdf doc docx xls xlsx csv ppt pptx',
  screenshot: 'png jpg jpeg webp heic',
  audio: 'mp3 m4a wav ogg opus',
};
const KIND_OF = new Map(
  Object.entries(TYPES).flatMap(([kind, list]) => list.split(' ').map((ext) => [ext, kind as SourceKind] as const)),
);

const saveAs = (as: string) =>
  `This file type isn't supported. Save it as ${as} and add it again. Your other files are fine.`;
const VIDEO = "Video isn't supported. Save the sound as .mp3 or .m4a and add that.";
const ADVICE: Record<string, string> = {
  ...Object.fromEntries(['xlsb', 'xlsm', 'ods', 'numbers'].map((ext) => [ext, saveAs('.xlsx or .csv')])),
  ...Object.fromEntries(['pages', 'odt', 'rtf'].map((ext) => [ext, saveAs('.docx or .pdf')])),
  mov: VIDEO,
  mp4: VIDEO,
};
const UNSUPPORTED =
  "This file type isn't supported. Add a chat export, email, Word, PDF or Excel file, screenshot or audio file.";

/** Rounded up, so a file just over a limit never looks as if it is on it. */
export function sizeLabel(bytes: number): string {
  if (bytes < 1_000_000) return `${Math.max(1, Math.ceil(bytes / 1000))} KB`;
  return `${Math.ceil(bytes / 100_000) / 10} MB`;
}

export const wordsLabel = (words: number) => `${words} ${words === 1 ? 'word' : 'words'}`;

/** Works for languages that don't put spaces between words. */
export const countWords = (text: string) =>
  [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)].filter((s) => s.isWordLike).length;

const key = (name: string) => name.normalize('NFC').trim().toLowerCase();

export function nameProblem(name: string, taken: string[], pasted = false): string | undefined {
  if (name.length > MAX_FILE_NAME) return `This name is too long. Use ${MAX_FILE_NAME} characters or fewer.`;
  const same = taken.find((t) => key(t) === key(name));
  return same && `There's already a source called ${same}. ${pasted ? 'Use another title' : 'Rename the file'}, or remove the other one first.`;
}

/** The type is a first guess from the file's name, which the person can change. */
export function checkFile(name: string, bytes: number, taken: string[]): { kind: SourceKind } | { error: string } {
  const ext = /\.([^.]+)$/.exec(name.trim())?.[1].toLowerCase() ?? '';
  const kind = KIND_OF.get(ext);
  if (!kind) return { error: Object.hasOwn(ADVICE, ext) ? ADVICE[ext] : UNSUPPORTED };
  if (bytes === 0) return { error: 'This file is empty. Check it opens on your computer, then add it again.' };
  if (bytes > MAX_BYTES) {
    return {
      error: `This file is too large (${sizeLabel(bytes)}). The limit is 50 MB. Split it, or add only the part about this process.`,
    };
  }
  const error = nameProblem(name, taken);
  return error ? { error } : { kind };
}

/** The same check in the browser, for a quick answer, and on the server, which decides. */
export function checkSource(item: NewSource, taken: string[], colleagues: string[]): SourceProblem | null {
  const file =
    item.words === undefined
      ? checkFile(item.name, item.bytes ?? 0, taken)
      : { error: nameProblem(item.name, taken, true) };
  if ('error' in file && file.error) return { field: 'file', text: file.error };
  if (!item.whose) return { field: 'whose', text: 'Say whose words are in it.' };
  if (item.whose !== 'colleagues') return null;
  if (item.people.length === 0) return { field: 'people', text: 'Choose at least one colleague.' };
  if (!item.people.every((id) => colleagues.includes(id))) {
    return { field: 'people', text: 'Choose colleagues from the list.' };
  }
  return null;
}
