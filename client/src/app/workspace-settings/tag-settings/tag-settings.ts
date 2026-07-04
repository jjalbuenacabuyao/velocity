import { Component, computed, inject } from '@angular/core';
import { TagQuery } from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { EditTagPopover } from '../edit-tag-popover/edit-tag-popover';
import { DeleteTagAlertDialog } from '../delete-tag-alert-dialog/delete-tag-alert-dialog';
import { NewTagPopover } from '../new-tag-popover/new-tag-popover';
import { params } from '@signality/core';
import { tagColorMapping } from '../../libs/utils';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';

@Component({
  selector: 'vel-tag-settings',
  imports: [
    EditTagPopover,
    DeleteTagAlertDialog,
    NewTagPopover,
    HlmSkeletonImports,
  ],
  templateUrl: './tag-settings.html',
  styleUrl: './tag-settings.css',
})
export class TagSettings {
  private tagQueryService = inject(TagQuery);

  protected readonly colorClass = tagColorMapping;

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly tagQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly tags = this.tagQuery.data;

  protected readonly skeletonRows = [0, 1, 2];
}
