import { Component, computed, inject, input } from '@angular/core';
import { StatusStore } from '../../core/store';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'vel-status-menu',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './status-menu.html',
  styleUrl: './status-menu.scss',
})
export class StatusMenu {
  private readonly statusStore = inject(StatusStore);

  readonly statusId = input.required<number>();

  protected status = computed(() => this.statusStore.getStatusById(this.statusId()));
  protected statusOptions = computed(() => this.statusStore.statuses());
}
