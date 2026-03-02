import { Component, computed, effect, inject, input } from '@angular/core';
import { PriorityLevelStore } from '../../core/store';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'vel-priority-level-menu',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './priority-level-menu.html',
  styleUrl: './priority-level-menu.scss',
})
export class PriorityLevelMenu {
  private readonly priorityLevelStore = inject(PriorityLevelStore);

  readonly priorityLevelId = input.required<number>();

  protected priorityLevel = computed(() =>
    this.priorityLevelStore.getPriorityLevelById(this.priorityLevelId())
  );
  protected priorityLevelOptions = computed(() => this.priorityLevelStore.priorityLevels());

  e = effect(() => {
    console.log(this.priorityLevelStore.isLoading());
    
  })
}
