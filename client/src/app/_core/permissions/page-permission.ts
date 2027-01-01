import { inject } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { CurrentUserQuery } from '@core/queries';
import { Page } from '@_shared/types';
import { injectTeamPermissions } from './team-permission';

type PageRights = Pick<Page, 'createdById' | 'editableBy'>;

export type PagePermissions = {
  isCreator: (page: PageRights) => boolean;
  /** Change what the page says, and see and restore what it said before. */
  canEdit: (page: PageRights) => boolean;
  /** Delete the page and choose who may edit it. */
  canManage: (page: PageRights) => boolean;
};

/** Mirrors the server's rules, for the workspace or the team in the route. */
export function injectPagePermissions(): PagePermissions {
  const currentUserQuery = inject(CurrentUserQuery);
  const team = injectTeamPermissions();
  const meQuery = injectQuery(() => ({ ...currentUserQuery.getMe() }));

  const isCreator = (page: PageRights) => {
    const id = meQuery.data()?.id;

    return id !== undefined && page.createdById === id;
  };

  return {
    isCreator,
    canEdit: (page) => page.editableBy === 'everyone' || isCreator(page),
    canManage: (page) => isCreator(page) || team.canManageTeam(),
  };
}
