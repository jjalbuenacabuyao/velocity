import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'vel-logo',
  templateUrl: './logo.html',
  styleUrl: './logo.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex',
  },
})
export class Logo {}
