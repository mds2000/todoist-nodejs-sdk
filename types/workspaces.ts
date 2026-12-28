/** The fields of a workspace (team) that `getWorkspaces` returns. `getWorkspaceById` returns the rest. */
export interface WorkspaceSummary {
  id: string;
  name: string;
  /** Empty when the workspace has none. */
  description: string;
  /** ID of the user who created the workspace. */
  creatorId: string;
  /** Date and time in ISO 8601 format, e.g. `2025-01-15T10:30:00Z`, or `null` if unknown. */
  createdAt: string | null;
  plan: 'STARTER' | 'BUSINESS';
  isGuestAllowed: boolean;
  /** Whether people can join with a link. `null` when you are not a member. */
  isLinkSharingEnabled: boolean | null;
  /** Whether the workspace is waiting for the confirmation of its trial. */
  isTrialPending: boolean;
  /** Email domain of the workspace, e.g. `example.com`, or `null` when it has none. */
  domainName: string | null;
  /** Whether users with an email of `domainName` can discover the workspace. */
  domainDiscovery: boolean;
  /** Whether only people with an email of the allowed domains can be members. */
  restrictEmailDomains: boolean;
  isDeleted: boolean;
}

/** Team workspace, whose projects are shared with its members. */
export interface Workspace extends WorkspaceSummary {
  /** Your role in the workspace, or `null` when you are not part of it. */
  role: 'ADMIN' | 'MEMBER' | 'GUEST' | null;
  /** `null` when you are not a member, for example as a guest. */
  currentMemberCount: number | null;
  /** Active projects. `null` when you are not a member, for example as a guest. */
  currentActiveProjects: number | null;
  /** Emails with a pending invitation. Empty when you are not a member. */
  pendingInvitations: string[];
  /** Whether the workspace is collapsed in your sidebar. */
  isCollapsed: boolean;
  /** URL of a 35px image, or `null` when the workspace has no logo. */
  logoSmall: string | null;
  /** URL of a 60px image, or `null` when the workspace has no logo. */
  logoMedium: string | null;
  /** URL of a 195px image, or `null` when the workspace has no logo. */
  logoBig: string | null;
  /** URL of a 640px image, or `null` when the workspace has no logo. */
  logoS640: string | null;
}
