import {
  Component,
  inject,
  Injector,
  runInInjectionContext,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import {
  injectTeamPermissions,
  TeamPermissions,
} from '@core/permissions/team-permission';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { TeamQuery } from '@core/queries/team-query';
import { UserQuery } from '@core/queries/user-query';
import { Issue, TeamRole } from '@_shared/types';
import { makeIssue, makeUser } from '@testing/fixtures';
import { provideTestQuery } from '@testing/query';
import { provideRouteParams } from '@testing/route';

@Component({ template: '' })
class Host {
  readonly injector = inject(Injector);
}

describe('injectTeamPermissions', () => {
  const ME = 'u-me';

  /**
   * Seeds the cache with the given roles and resolves the permission object
   * inside a live component so `injectQuery` reads settled data.
   */
  async function permissionsFor(options: {
    teamRole?: TeamRole;
    workspaceRole?: string;
  }): Promise<TeamPermissions> {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });

    TestBed.configureTestingModule({
      providers: [
        provideTestQuery(client),
        provideRouteParams({ workspaceId: 'w1', teamId: 't1' }),
      ],
    });

    const currentUserQuery = TestBed.inject(CurrentUserQuery);
    const teamQuery = TestBed.inject(TeamQuery);
    const userQuery = TestBed.inject(UserQuery);

    client.setQueryData(currentUserQuery.keys.me, makeUser({ id: ME }));
    client.setQueryData(
      teamQuery.keys.teamMembers('t1'),
      options.teamRole ? [{ id: ME, role: options.teamRole }] : [],
    );
    client.setQueryData(
      userQuery.keys.workspaceMembers('w1'),
      options.workspaceRole ? [{ id: ME, role: options.workspaceRole }] : [],
    );

    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();

    return runInInjectionContext(fixture.componentInstance.injector, () =>
      injectTeamPermissions(),
    );
  }

  it('reports the role the user holds in the active team', async () => {
    const permissions = await permissionsFor({ teamRole: 'lead' });

    expect(permissions.teamRole()).toBe('lead');
  });

  it('reports no role for a non-member', async () => {
    const permissions = await permissionsFor({});

    expect(permissions.teamRole()).toBeUndefined();
    expect(permissions.isAdmin()).toBe(false);
    expect(permissions.canManageTeam()).toBe(false);
  });

  it('treats workspace admin as a super-role over the whole team', async () => {
    const permissions = await permissionsFor({ workspaceRole: 'admin' });

    expect(permissions.isAdmin()).toBe(true);
    expect(permissions.canManageTeam()).toBe(true);
    expect(permissions.canEditDependencies()).toBe(true);
    expect(permissions.canEditIssue(makeIssue())).toBe(true);
  });

  it('lets a team lead manage the team and its sprints', async () => {
    const permissions = await permissionsFor({ teamRole: 'lead' });

    expect(permissions.canManageTeam()).toBe(true);
    expect(permissions.canManageSprints()).toBe(true);
  });

  it('does not let a plain member manage the team', async () => {
    const permissions = await permissionsFor({ teamRole: 'member' });

    expect(permissions.canManageTeam()).toBe(false);
    expect(permissions.canEditDependencies()).toBe(true);
    expect(permissions.canEditIssue(makeIssue())).toBe(true);
  });

  it('aliases sprint management to team management', async () => {
    const permissions = await permissionsFor({ teamRole: 'member' });

    expect(permissions.canManageSprints()).toBe(permissions.canManageTeam());
  });

  describe('reporter', () => {
    it('may edit only the issues they raised', async () => {
      const permissions = await permissionsFor({ teamRole: 'reporter' });
      const own: Issue = makeIssue({ createdById: ME });
      const someoneElses: Issue = makeIssue({ createdById: 'u-other' });

      expect(permissions.canEditIssue(own)).toBe(true);
      expect(permissions.canEditIssue(someoneElses)).toBe(false);
    });

    it('may never edit dependencies, even on their own issue', async () => {
      // Dependencies rewire other people's issues too, so they stay off-limits.
      const permissions = await permissionsFor({ teamRole: 'reporter' });

      expect(permissions.canEditDependencies()).toBe(false);
    });

    it('cannot edit when no issue is supplied', async () => {
      const permissions = await permissionsFor({ teamRole: 'reporter' });

      expect(permissions.canEditIssue(undefined)).toBe(false);
    });
  });

  it('denies everything to a user with no role anywhere', async () => {
    const permissions = await permissionsFor({});

    expect(permissions.canEditIssue(makeIssue({ createdById: ME }))).toBe(
      false,
    );
    expect(permissions.canEditDependencies()).toBe(false);
  });
});
