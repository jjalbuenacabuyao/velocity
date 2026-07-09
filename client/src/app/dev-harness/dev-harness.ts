import { Component } from '@angular/core';
import { TagSelection } from '../libs/ui/tag-selection/tag-selection';
import { SprintSelection } from '../libs/ui/sprint-selection/sprint-selection';
import { SprintQuery, TagQuery } from '../libs/queries';

const base = {
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  deletedAt: null,
  createdById: 'u1',
  workspaceId: 'test',
};
const SPRINTS = [{ ...base, id: 's1', title: 'Sprint 42', description: '', startDate: null, endDate: null }];
const TAGS = [
  { ...base, id: 't1', name: 'frontend', color: 'red' },
  { ...base, id: 't2', name: 'backend', color: 'blue' },
  { ...base, id: 't3', name: 'design', color: 'green' },
];
const q = (key: string, data: unknown) => ({ queryKey: ['dev', key], queryFn: async () => data });

@Component({
  selector: 'vel-dev-harness',
  imports: [TagSelection, SprintSelection],
  providers: [
    { provide: SprintQuery, useValue: { getWorkspaceSprints: () => q('sp', SPRINTS) } },
    { provide: TagQuery, useValue: { getWorkspaceTags: () => q('tg', TAGS) } },
  ],
  template: `
    <div class="p-8 flex flex-col gap-8 bg-background text-foreground">
      <h2 class="text-lg font-semibold">Tag dimensions vs sprint</h2>
      <div class="scale-[4] origin-left flex items-center gap-0.5 w-fit">
        <span class="text-[4px]">sprint</span>
        <vel-sprint-selection [iconOnly]="true" [sprintId]="'s1'" />
        <span class="text-[4px]">tag-empty</span>
        <vel-tag-selection [iconOnly]="true" [chips]="true" [tagIds]="[]" />
        <span class="text-[4px]">tag-filled</span>
        <vel-tag-selection [iconOnly]="true" [chips]="true" [tagIds]="['t1','t2','t3']" />
      </div>
    </div>
  `,
})
export class DevHarness {}
