import { OverlayModule } from '@angular/cdk/overlay';
import { Component, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';

@Component({
  selector: 'vel-label-selection',
  imports: [MatButtonModule, MatIconModule, OverlayModule, MatCardModule, MatListModule],
  templateUrl: './label-selection.html',
  styleUrl: './label-selection.css',
})
export class LabelSelection {
  protected isOverlayOpen = signal(false);
}
