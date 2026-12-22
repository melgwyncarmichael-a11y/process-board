/** What is hidden from the AI unless someone gives a reason. In the order people see them. */
export const PRIVATE = {
  names: 'names of new joiners and outside people',
  pay: 'salary, ID and bank details',
  contact: 'phone numbers and email addresses',
} as const;
export type Private = keyof typeof PRIVATE;
export const PRIVATE_KINDS = Object.keys(PRIVATE) as Private[];
export const isPrivate = (value: unknown): value is Private => PRIVATE_KINDS.some((k) => k === value);

/** What stands in for hidden words. The words themselves are never kept or sent. */
export const LABELS = { NAME: 'names', SALARY: 'pay', BANK: 'pay', ID: 'pay', PHONE: 'contact', EMAIL: 'contact' } as const;
export type Label = keyof typeof LABELS;
/** A piece of a quote. visible: someone let the AI see what is behind the label. */
export type QuotePart = string | { label: Label; visible: boolean };

export const PROMISES = [
  'The map is for improving work, not for performance reviews.',
  'Pain points are grouped; nothing shown from fewer than three people.',
  'Role changes are discussed with the people affected first.',
];

export const MAX_REASON = 200;
export type ReasonState = { values: { reason: string }; errors: { reason?: string } };

const semicolons = (kinds: Private[]) => kinds.map((k) => PRIVATE[k]).join('; ');
/** Everything not in `visible`, as words, or '' when nothing is left. */
export const stillHidden = (visible: Private[]) => semicolons(PRIVATE_KINDS.filter((k) => !visible.includes(k)));
export const sentenceCase = (text: string) => text[0].toUpperCase() + text.slice(1);
