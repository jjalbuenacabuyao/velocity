import { Component, input } from '@angular/core';
import { Issue } from '../../../libs/types';

@Component({
  selector: 'vel-issue-row',
  imports: [],
  templateUrl: './issue-row.html',
  styleUrl: './issue-row.css',
})
export class IssueRow {
  readonly issue = input.required<Issue>();
}
