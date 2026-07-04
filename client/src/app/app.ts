import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { RouteProgressBar } from './route-progress-bar/route-progress-bar';

@Component({
  selector: 'vel-root',
  imports: [RouterOutlet, RouteProgressBar],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
