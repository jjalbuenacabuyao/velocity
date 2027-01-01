import { Issue, UpdateIssueRequest } from '@_shared/types';

/** The issue as it will be once the server has saved the changes. */
export function withIssueChanges(
  issue: Issue,
  { customFields, ...changes }: UpdateIssueRequest,
): Issue {
  const changed: Issue = { ...issue, ...changes };

  // A milestone is its project's.
  if (
    changes.milestoneId === undefined &&
    changed.projectId !== issue.projectId
  ) {
    changed.milestoneId = null;
  }

  if (customFields) {
    changed.customFields = { ...issue.customFields };
    for (const [id, value] of Object.entries(customFields)) {
      if (value === null) delete changed.customFields[id];
      else changed.customFields[id] = value;
    }
  }

  return changed;
}
