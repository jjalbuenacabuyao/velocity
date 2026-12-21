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
import { FRAMES, WINDOW_SIZE } from '../screens';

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
const share = (pixels: number) => (pixels / WINDOW_SIZE.width) * 100;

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

  /** What is behind the view's pieces, one picture for each frame. */
  protected readonly layers = computed(() =>
    FRAMES.map((_, frame) => `${this.view()}-${frame}`),
  );

  /** The view's cards or rows, each where the current frame has it. */
  protected readonly pieces = computed(() => {
    const view = this.view();
    const step = this.step();
    const frames = FRAMES.map((frame) => frame.views[view]);

    // In a fixed order, so that each stays one element wherever it goes.
    return frames[0].map(({ key }) => {
      const places = frames.map((pieces) =>
        pieces.find((piece) => piece.key === key)!,
      );
      const place = places[step];
      // Every look it takes: they are all loaded before one is needed.
      const looks = [...new Set(places.map((each) => each.image))];

      return {
        id: `${view}/${key}`,
        looks,
        look: looks.indexOf(place.image),
        x: share(place.x),
        y: share(place.y),
        width: share(place.width),
        moved: FRAMES[step].moved === key,
      };
    });
  });

  protected readonly caption = computed(() => FRAMES[this.step()].caption);

  protected image(name: string) {
    return `home/${this.theme()}/${name}.webp`;
  }

  protected selectView(value: unknown) {
    const view = VIEWS.find((option) => option.id === value);
    if (!view) return;

    this.view.set(view.id);
  }

  private advance() {
    if (
      this.paused() ||
      !this.onScreen().isVisible ||
      this.pageState() !== 'visible'
    ) {
      return;
    }

    this.step.update((step) => (step + 1) % FRAMES.length);
  }
}
