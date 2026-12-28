import { Todoist, type Workspace, type WorkspaceSummary } from '../index';
import { API, errorResponse, okResponse, rawWorkspace } from './helpers';

const expectedSummary: WorkspaceSummary = {
  id: '123456',
  name: 'Todoist',
  description: 'Team workspace',
  creatorId: '1234567',
  createdAt: '2025-01-15T10:30:00Z',
  plan: 'STARTER',
  isGuestAllowed: true,
  isLinkSharingEnabled: true,
  isTrialPending: false,
  domainName: 'example.com',
  domainDiscovery: false,
  restrictEmailDomains: false,
  isDeleted: false,
};

const expectedWorkspace: Workspace = {
  ...expectedSummary,
  role: 'ADMIN',
  currentMemberCount: 5,
  currentActiveProjects: 10,
  pendingInvitations: ['foo@example.com'],
  isCollapsed: false,
  logoSmall: 'https://example.com/logo_small.jpg',
  logoMedium: 'https://example.com/logo_medium.jpg',
  logoBig: 'https://example.com/logo_big.jpg',
  logoS640: 'https://example.com/logo_s640.jpg',
};

describe('Todoist Workspaces', () => {
  const todoist = new Todoist({ apiKey: 'test-api-key' });
  const mockFetch = jest.fn();

  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch;
  });

  it('getWorkspaces maps the plain array of the API, with only the fields that it sends', async () => {
    // Shape of the real API, which is not the one of the spec.
    const listed = {
      id: 123456,
      initiated_by_uid: 1234567,
      name: 'Todoist',
      creator_id: 1234567,
      description: 'Team workspace',
      plan: 'STARTER',
      image_id: null,
      is_link_sharing_enabled: true,
      is_guest_allowed: true,
      is_trial_pending: false,
      invite_code: 'secret-code',
      domain_name: 'example.com',
      domain_discovery: false,
      restrict_email_domains: false,
      date_created: '2025-01-15T10:30:00Z',
      is_deleted: false,
      custom_sorting_applied: false,
      properties: {},
    };
    mockFetch.mockResolvedValue(okResponse([listed, { ...listed, id: 2 }]));
    const workspaces = await todoist.workspaces.getWorkspaces();
    expect(workspaces).toStrictEqual([expectedSummary, { ...expectedSummary, id: '2' }]);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toBe(`${API}workspaces`);
    expect(mockFetch.mock.calls[0][1].method).toBe('GET');
  });

  it('getWorkspaces also accepts the shape of the spec', async () => {
    mockFetch.mockResolvedValue(okResponse([rawWorkspace()]));
    await expect(todoist.workspaces.getWorkspaces()).resolves.toStrictEqual([expectedSummary]);
  });

  it('getWorkspaces returns an empty array without workspaces', async () => {
    mockFetch.mockResolvedValue(okResponse([]));
    await expect(todoist.workspaces.getWorkspaces()).resolves.toEqual([]);
  });

  it('getWorkspaceById gets one, with null for the fields that a guest or a missing logo leaves out', async () => {
    const { logo_small, logo_medium, logo_big, logo_s640, ...raw } = rawWorkspace({
      role: 'GUEST',
      current_member_count: null,
      current_active_projects: null,
      is_link_sharing_enabled: null,
      pending_invitations: undefined,
      domain_name: null,
    }) as Record<string, unknown>;
    mockFetch.mockResolvedValue(okResponse(raw));
    await expect(todoist.workspaces.getWorkspaceById('123456')).resolves.toEqual({
      ...expectedWorkspace,
      role: 'GUEST',
      currentMemberCount: null,
      currentActiveProjects: null,
      isLinkSharingEnabled: null,
      pendingInvitations: [],
      domainName: null,
      logoSmall: null,
      logoMedium: null,
      logoBig: null,
      logoS640: null,
    });
    expect(mockFetch.mock.calls[0][0]).toBe(`${API}workspaces/123456`);
  });

  it('leaves out the invite code', async () => {
    mockFetch.mockResolvedValue(okResponse(rawWorkspace({ invite_code: 'secret-code' })));
    expect(JSON.stringify(await todoist.workspaces.getWorkspaceById('1'))).not.toContain('secret-code');
  });

  it('requires workspaceId', async () => {
    await expect(todoist.workspaces.getWorkspaceById('')).rejects.toThrow(
      'workspaceId is required to getWorkspaceById',
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('exposes the status on failure', async () => {
    mockFetch.mockResolvedValue(errorResponse(403, { error: 'Forbidden' }));
    await expect(todoist.workspaces.getWorkspaceById('1')).rejects.toMatchObject({ status: 403 });
  });
});
