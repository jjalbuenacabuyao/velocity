import { Base } from './base';
import { User } from './user';

/**
 * A free-form rich-text document. `teamId` is what makes it a team page —
 * `null` means it belongs to the workspace and every member can see it.
 */
export type Page = Base & {
  title: string;
  content: string;
  workspaceId: string;
  teamId: string | null;
  createdBy: User;
  updatedById: string | null;
  updatedBy?: User;
};

/** What the list endpoints return — the same row minus the document body. */
export type PageSummary = Omit<Page, 'content' | 'workspaceId' | 'deletedAt'>;

export type CreatePageRequest = Pick<Page, 'title'> &
  Partial<Pick<Page, 'content'>>;

export type UpdatePageRequest = Partial<Pick<Page, 'title' | 'content'>>;
