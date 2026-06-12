import { Component } from '@angular/core';
import { StatusGroupAccordion } from './status-group-accordion/status-group-accordion';

@Component({
  selector: 'vel-team-issues',
  imports: [StatusGroupAccordion],
  templateUrl: './team-issues.html',
  styleUrl: './team-issues.css',
})
export class TeamIssues {}
