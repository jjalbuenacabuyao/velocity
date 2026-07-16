import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The Velocity brand mark: a leaning "V" on a rounded tile.
 *
 * The glyph is inline SVG rather than an ng-icon so it needs no icon provider,
 * and so `public/logo.svg` and the favicon can be generated from the same path.
 * It is decorative — every call site pairs it with the name in text.
 */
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
