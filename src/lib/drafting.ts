export type LeftOut = {
  name: string;
  /** no_words: ready, but the simulated AI has no sample of it. */
  why: 'on_hold' | 'refused' | 'transcribing' | 'no_words';
};

export type DraftingView =
  /** The first three are only ever sent to the owner. */
  | {
      state: 'can_start';
      makes: number;
      /** The names of the sources it will read. */
      reads: string[];
      leftOut: LeftOut[];
      answers: number;
      open: number;
      /** Development only: offer to make it fail. */
      canFail: boolean;
    }
  | { state: 'nothing_to_read'; makes: number }
  /** The simulated AI has no first draft for this process. */
  | { state: 'no_sample' }
  | {
      state: 'working';
      makes: number;
      percent: number;
      /** null while it draws the map. The name is missing if the source was removed meanwhile. */
      reading: { name?: string; at: number; of: number } | null;
    }
  /** job: only for the owner, who can try again. */
  | { state: 'failed'; makes: number; job?: string };
