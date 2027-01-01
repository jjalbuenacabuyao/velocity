import { PageVersionSummary } from './page';

export type TrashType = 'issue' | 'project' | 'sprint' | 'page';

/** Something deleted, under the ID it had and will have again. */
export type TrashedItem = {
  id: string;
  workspaceId: string;
  teamId: string | null;
  type: TrashType;
  title: string;
  issueKey: string | null;
  deletedAt: string;
};

export type TrashListItem = TrashedItem & {
  deletedBy: PageVersionSummary['createdBy'];
  expiresAt: string;
};
