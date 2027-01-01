import { Base } from './base';
import { User } from './user';

/** Who may change a page, out of those who may read it. */
export type PageEditors = 'everyone' | 'creator';

/**
 * A free-form rich-text document. `teamId` is what makes it a team page —
 * `null` means it belongs to the workspace and every member can see it.
 */
export type Page = Base & {
  title: string;
  content: string;
  editableBy: PageEditors;
  workspaceId: string;
  teamId: string | null;
  createdBy: User;
  updatedById: string | null;
  updatedBy?: User;
};

export type PageSummary = Omit<Page, 'content' | 'workspaceId' | 'deletedAt'>;

export type CreatePageRequest = Pick<Page, 'title'> &
  Partial<Pick<Page, 'content' | 'editableBy'>>;

export type UpdatePageRequest = Partial<Pick<Page, 'title' | 'content'>>;

/** What a page said once someone had finished working on it. */
export type PageVersion = Pick<
  Page,
  'id' | 'title' | 'content' | 'createdBy' | 'createdAt' | 'updatedAt'
> & {
  /** When the version this one brought back was written. */
  restoredFrom: string | null;
};

export type PageVersionSummary = Omit<PageVersion, 'content'>;
