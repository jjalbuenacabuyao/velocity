import { Component, input } from '@angular/core';
import { Issue } from '../../../libs/types';
import { PriorityLevelSelection } from '../../../libs/ui/priority-level-selection/priority-level-selection';
import { StatusSelection } from '../../../libs/ui/status-selection/status-selection';
import { AssigneeSelection } from '../../../libs/ui/assignee-selection/assignee-selection';
import { TagSelection } from '../../../libs/ui/tag-selection/tag-selection';
import { DateSelection } from '../../../libs/ui/date-selection/date-selection';

@Component({
  selector: 'vel-issue-row',
  imports: [
    PriorityLevelSelection, 
    StatusSelection, 
    AssigneeSelection, 
    TagSelection,
    DateSelection,
  ],
  templateUrl: './issue-row.html',
  styleUrl: './issue-row.css',
})
export class IssueRow {
  readonly issue = input.required<Issue>();
}
