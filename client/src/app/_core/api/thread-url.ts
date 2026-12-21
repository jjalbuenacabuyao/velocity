import { Thread } from '@_shared/types';

export function threadUrl(workspaceId: string, { type, id }: Thread): string {
  return `/api/workspaces/${workspaceId}/${type}s/${id}`;
}
