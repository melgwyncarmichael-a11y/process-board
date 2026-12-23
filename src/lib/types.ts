export type Role = 'viewer' | 'contributor' | 'verifier' | 'approver' | 'owner';
export type AccessLevel = 'open' | 'team' | 'restricted';

/** in_review: sent for verification, not yet approved. */
export type VersionStatus = 'in_review' | 'approved';

/** What the viewer may do. Worked out on the server; the UI only reads it. */
export type Capabilities = {
  canViewEvidence: boolean;
  canEditDraft: boolean;
  canVerifyLaneIds: string[];
  canApprove: boolean;
  canManageAccess: boolean;
  canAcceptSuggestions: boolean;
  canAddSources: boolean;
  canAnswerQuestions: boolean;
  canSaveNumbers: boolean;
  canComment: boolean;
  canSendForVerification: boolean;
  canSetSignOffFlag: boolean;
  canChangeScores: boolean;
  canSendDecision: boolean;
  canExport: boolean;
};

export type DraftSummary = { number: number; openQuestions: number };
/** onHold includes sources someone said no to. */
export type SourceCounts = { read: number; ready: number; transcribing: number; onHold: number };
export type VersionSummary = { number: number; status: VersionStatus; verified: number; verifiers: number };

export type GroupLink = { id: string; name: string };

export type GrantedProcess = {
  access: 'granted';
  id: string;
  name: string;
  area: string;
  group?: GroupLink;
  level: AccessLevel;
  owner: string;
  approver?: string;
  role: Role;
  can: Capabilities;
  sources: SourceCounts;
  draft?: DraftSummary;
  version?: VersionSummary;
};

export type ProcessSummary = { access: 'none'; id: string; name: string } | GrantedProcess;
