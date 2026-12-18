/** in_review: sent for verification, not yet approved. */
export type VersionStatus = 'in_review' | 'approved';

export type ProcessSummary =
  | { access: 'none'; id: string; name: string }
  | {
      access: 'granted';
      id: string;
      name: string;
      area: string;
      draft?: { number: number; openQuestions: number };
      sources: { read: number; onHold: number };
      version?: {
        number: number;
        status: VersionStatus;
        verified: number;
        verifiers: number;
        approver: string;
      };
    };

export type GrantedProcess = Extract<ProcessSummary, { access: 'granted' }>;
