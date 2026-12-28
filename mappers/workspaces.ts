import type { RawWorkspace } from '../raw';
import type { Workspace } from '../types';
import { nullable } from './common';

/**
 * The list endpoint sends the IDs as numbers, although the spec says text.
 *
 * Leaves out `invite_code` on purpose: anyone who has it can join the workspace.
 */
export const mapWorkspace = (w: RawWorkspace): Workspace => ({
  id: String(w.id),
  name: w.name,
  description: w.description ?? '',
  creatorId: String(w.creator_id),
  createdAt: nullable(w.created_at),
  role: nullable(w.role),
  plan: w.plan,
  currentMemberCount: nullable(w.current_member_count),
  currentActiveProjects: nullable(w.current_active_projects),
  pendingInvitations: w.pending_invitations ?? [],
  isGuestAllowed: Boolean(w.is_guest_allowed),
  isLinkSharingEnabled: nullable(w.is_link_sharing_enabled),
  isTrialPending: Boolean(w.is_trial_pending),
  domainName: nullable(w.domain_name),
  domainDiscovery: Boolean(w.domain_discovery),
  restrictEmailDomains: Boolean(w.restrict_email_domains),
  isCollapsed: Boolean(w.is_collapsed),
  isDeleted: Boolean(w.is_deleted),
  logoSmall: nullable(w.logo_small),
  logoMedium: nullable(w.logo_medium),
  logoBig: nullable(w.logo_big),
  logoS640: nullable(w.logo_s640),
});
