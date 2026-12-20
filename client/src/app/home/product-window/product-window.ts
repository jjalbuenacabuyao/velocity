import {
  Component,
  computed,
  ElementRef,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucidePause, lucidePlay } from '@ng-icons/lucide';
import { mediaQuery } from '@signality/core/browser/media-query';
import { pageVisibility } from '@signality/core/browser/page-visibility';
import { elementVisibility } from '@signality/core/elements/element-visibility';
import { interval } from '@signality/core/scheduling/interval';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { ThemeStore } from '@_shared/ui-widgets/theme/theme';
import { BOARD_SIZE, FRAMES } from '../screens';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const TICK_MS = 2800;

const VIEWS = [
  { id: 'board', name: 'Board' },
  { id: 'list', name: 'List' },
  { id: 'table', name: 'Table' },
  { id: 'gantt', name: 'Gantt' },
] as const;
type View = (typeof VIEWS)[number]['id'];

/** A length in the capture, as hundredths of the capture's width. */
const share = (pixels: number) => (pixels / BOARD_SIZE.width) * 100;

// Each card in a fixed order, so that it stays one element wherever it goes,
// with every look it takes: they are all loaded before one is needed.
const CARDS = FRAMES[0].cards.map(({ key }) => ({
  key,
  looks: [
    ...new Set(
      FRAMES.flatMap((frame) => frame.cards)
        .filter((card) => card.key === key)
        .map((card) => card.image),
    ),
  ],
}));

@Component({
  selector: 'vel-product-window',
  imports: [NgIcon, HlmButtonImports, HlmToggleGroupImports],
  templateUrl: './product-window.html',
  styleUrl: './product-window.css',
})
export class ProductWindow {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly theme = inject(ThemeStore).theme;
  private readonly reducedMotion = mediaQuery(REDUCED_MOTION, {
    initialValue: window.matchMedia(REDUCED_MOTION).matches,
  });
  private readonly pageState = pageVisibility();
  private readonly onScreen = elementVisibility(this.host);

  protected readonly views = VIEWS;
  protected readonly frames = FRAMES;
  protected readonly icons = { play: lucidePlay, pause: lucidePause };

  protected readonly view = signal<View>('board');
  protected readonly step = signal(0);
  protected readonly paused = linkedSignal(() => this.reducedMotion());
  private readonly ticker = interval(() => this.advance(), TICK_MS);

  protected readonly cards = computed(() => {
    const step = this.step();

    return CARDS.map(({ key, looks }) => {
      const at = (frame: number) =>
        FRAMES[frame].cards.find((card) => card.key === key)!;
      const card = at(step);

      return {
        key,
        looks,
        look: looks.indexOf(card.image),
        x: share(card.x),
        y: share(card.y),
        width: share(card.width),
        moved: step > 0 && at(step - 1).image !== card.image,
      };
    });
  });

  protected readonly caption = computed(() => {
    const view = VIEWS.find((option) => option.id === this.view())!;

    return view.id === 'board'
      ? FRAMES[this.step()].caption
      : `The same issues in the ${view.name} view`;
  });

  protected image(name: string) {
    return `home/${this.theme()}/${name}.webp`;
  }

  protected selectView(value: unknown) {
    const view = VIEWS.find((option) => option.id === value);
    if (!view) return;

    // The other views were captured before anything moved.
    this.step.set(0);
    this.view.set(view.id);
  }

  private advance() {
    if (
      this.paused() ||
      this.view() !== 'board' ||
      !this.onScreen().isVisible ||
      this.pageState() !== 'visible'
    ) {
      return;
    }

    this.step.update((step) => (step + 1) % FRAMES.length);
  }
}
