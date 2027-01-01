import { CreateIssueRequest, IssueTemplate } from '@_shared/types';

type TemplateFields = Partial<
  Pick<
    CreateIssueRequest,
    | 'title'
    | 'description'
    | 'statusId'
    | 'priorityLevelId'
    | 'assigneeId'
    | 'tagIds'
  >
>;

export type AppliedTemplate = {
  template: IssueTemplate;
  /** What it put in the issue, and what was there before. */
  put: TemplateFields;
  replaced: TemplateFields;
};

/**
 * Fills an issue in from a template. Text that was typed is kept: the title as
 * it is, and the description above the template's.
 */
export function withTemplate(
  issue: CreateIssueRequest,
  template: IssueTemplate,
): { issue: CreateIssueRequest; applied: AppliedTemplate } {
  const put: TemplateFields = {};

  if (template.title && !issue.title.trim()) {
    // The server trims titles, and a prefix such as "Bug:" is typed on from.
    put.title = `${template.title} `;
  }
  if (template.description) {
    put.description = joinRichText(issue.description, template.description);
  }
  if (template.statusId) put.statusId = template.statusId;
  if (template.priorityLevelId) put.priorityLevelId = template.priorityLevelId;
  if (template.assigneeId) put.assigneeId = template.assigneeId;
  if (template.tagIds.length > 0) put.tagIds = template.tagIds;

  const replaced = Object.fromEntries(
    Object.keys(put).map((field) => [
      field,
      issue[field as keyof TemplateFields],
    ]),
  );

  return {
    issue: { ...issue, ...put },
    applied: { template, put, replaced },
  };
}

/** The issue without what the template put in it and nobody has changed since. */
export function withoutTemplate(
  issue: CreateIssueRequest,
  { put, replaced }: AppliedTemplate,
): CreateIssueRequest {
  const untouched = Object.entries(replaced).filter(([name]) => {
    const field = name as keyof TemplateFields;

    return JSON.stringify(issue[field]) === JSON.stringify(put[field]);
  });

  return { ...issue, ...Object.fromEntries(untouched) };
}

function joinRichText(above: string, below: string): string {
  if (!above.trim()) return below;

  return `<div class="editor">${innerHtml(above)}${innerHtml(below)}</div>`;
}

// The editor keeps what it holds in an element of its own.
function innerHtml(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;

  return template.content.querySelector('div.editor')?.innerHTML ?? html;
}
