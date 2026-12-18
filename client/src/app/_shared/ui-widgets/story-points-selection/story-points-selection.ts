import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideHash } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

import { nextControlId } from '@_shared/utils/control-id';

@Component({
  selector: 'vel-story-points-selection',
  imports: [
    HlmComboboxImports,
    HlmButtonImports,
    HlmFieldImports,
    NgIcon,
    HlmTooltipImports,
  ],
  templateUrl: './story-points-selection.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucideHash })],
})
export class StoryPointsSelection implements FormValueControl<number | null> {
  protected readonly controlId = nextControlId('story-points');

  readonly storyPoints = input<number | null>(null);
  readonly iconOnly = input(false);
  readonly plain = input(false);
  readonly align = input<'start' | 'end'>('end');
  readonly block = input(false);

  protected readonly options = [1, 2, 3, 5, 8, 13, 21];
  protected readonly hashIcon = lucideHash;

  readonly selected = signal<number | null>(null);
  readonly value = model<number | null>(null);
  readonly storyPointsChanged = output<number | null>();

  private readonly syncSelected = effect(() => {
    const points = this.storyPoints();
    if (untracked(this.selected) === points) return;

    this.selected.set(points);
    this.value.set(points);
  });

  select(points: number | null | undefined) {
    const value = points ?? null;
    this.selected.set(value);
    this.value.set(value);
    this.storyPointsChanged.emit(value);
  }
}
