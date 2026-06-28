import { Menu, MenuContent, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { OverlayModule } from '@angular/cdk/overlay';
import {
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSquareArrowOutUpRight, lucideTrash } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { IssueMutation } from '../../../libs/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';

@Component({
  selector: 'vel-issue-context-menu',
  imports: [
    Menu,
    MenuContent,
    MenuItem,
    MenuTrigger,
    OverlayModule,
    HlmButtonImports,
    NgIcon,
  ],
  templateUrl: './issue-context-menu.html',
  styleUrl: './issue-context-menu.css',
  viewProviders: [provideIcons({ lucideSquareArrowOutUpRight, lucideTrash })],
})
export class IssueContextMenu {
  readonly issueId = input.required<string>();

  private issueMutation = inject(IssueMutation);

  readonly trigger = viewChild.required<MenuTrigger<string>>('trigger');
  readonly contextMenu = viewChild<Menu<string>>('contextMenu');

  readonly menuPosition = signal({ x: 0, y: 0 });
  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly deleteIssueMutation = injectMutation(() => ({
    ...this.issueMutation.delete(this.workspaceId()!, this.teamId()),
  }));

  onContextMenu(event: MouseEvent) {
    event.preventDefault();
    // Update position coordinates
    this.menuPosition.set({ x: event.clientX, y: event.clientY });
    // Open the menu via the trigger
    this.trigger().open();
  }

  onItemSelected(value: string) {
    switch (value) {
      case 'delete':
        this.deleteIssue();
        break;
    }
  }

  onOverlayKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      this.closeContextMenu();
    }
  }

  closeContextMenu() {
    if (this.trigger().expanded()) {
      this.trigger().close();
    }
  }

  private deleteIssue() {
    this.deleteIssueMutation.mutate(this.issueId());
    this.closeContextMenu();
  }
}
