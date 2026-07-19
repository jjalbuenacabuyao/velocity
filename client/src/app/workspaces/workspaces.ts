import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Shell } from './shell/shell';

@Component({
  selector: 'vel-workspaces',
  imports: [Shell],
  templateUrl: './workspaces.html',
  styleUrl: './workspaces.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Workspaces {}
