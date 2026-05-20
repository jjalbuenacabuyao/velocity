import { CdkDrag, CdkDragEnd, CdkDragPreview, CdkDragStart } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MinimalIssue, PriorityLevel } from '@core/types';

@Component({
  selector: 'vel-issue-card',
  imports: [CdkDrag, CdkDragPreview, MatCardModule, MatIcon, MatTooltipModule],
  templateUrl: './issue-card.html',
  styleUrl: './issue-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueCard {
  private suppressClick = false;

  readonly issue = input.required<MinimalIssue>();
  readonly priorityLevels = input.required<PriorityLevel[]>();
  readonly openIssue = input.required<(issue: MinimalIssue) => void>();

  readonly priorityLevel = computed(() =>
    this.priorityLevels().find((item) => item.id === this.issue().priorityLevelId),
  );

  readonly priorityLevelIcon = computed(() => {
    const priorityLevel = this.priorityLevel();
    if (priorityLevel?.icon) return priorityLevel.icon;

    switch (priorityLevel?.title.toLowerCase()) {
      case 'low':
        return 'stat_minus_1';
      case 'medium':
        return 'remove';
      case 'high':
        return 'stat_1';
      case 'urgent':
        return 'stat_2';
      default:
        return 'remove';
    }
  });

  readonly priorityLevelTitle = computed(() => this.priorityLevel()?.title ?? 'No Priority');
  readonly assignees = computed(() => this.issue().assignees.slice(0, 2));

  assigneeInitials(firstName: string, lastName: string, email: string) {
    const initials = `${firstName[0] ?? ''}${lastName[0] ?? ''}`.trim();
    return initials || email.slice(0, 2).toUpperCase();
  }

  handleClick(event: MouseEvent) {
    if (this.suppressClick) {
      event.preventDefault();
      event.stopPropagation();
      this.suppressClick = false;
      return;
    }

    this.openIssue()(this.issue());
  }

  protected handleDragStarted(event: CdkDragStart<MinimalIssue>) {
    this.suppressClick = true;
  }

  protected handleDragEnded(_event: CdkDragEnd) {
    queueMicrotask(() => {
      this.suppressClick = false;
    });
  }
}
