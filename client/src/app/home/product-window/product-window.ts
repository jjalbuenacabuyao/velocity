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
// Tailwind's `sm`, from where the page has room for the desktop layout.
const WIDE = '(min-width: 640px)';
const TICK_MS = 2800;

const VIEWS = [
  { id: 'board', name: 'Board' },
  { id: 'list', name: 'List' },
  { id: 'table', name: 'Table' },
  { id: 'gantt', name: 'Gantt' },
] as const;
type View = (typeof VIEWS)[number]['id'];

/** What the phone's later frames show; the first is always there. */
const PHONE_LAYERS = FRAMES.slice(1).map((_, index) => `phone-${index + 1}`);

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
  protected readonly wide = mediaQuery(WIDE, {
    initialValue: window.matchMedia(WIDE).matches,
  });
  private readonly pageState = pageVisibility();
  private readonly onScreen = elementVisibility(this.host);

  protected readonly views = VIEWS;
  protected readonly phoneLayers = PHONE_LAYERS;
  protected readonly icons = { play: lucidePlay, pause: lucidePause };

  protected readonly view = signal<View>('board');
  protected readonly step = signal(0);
  protected readonly paused = linkedSignal(() => this.reducedMotion());
  private readonly ticker = interval(() => this.advance(), TICK_MS);

  /** What is behind the view's pieces, one picture for each frame. */
  protected readonly layers = computed(() =>
    FRAMES.map((_, frame) => `${this.view()}-${frame}`),
  );

  /** How the view's cards or rows look, in any of the frames. */
  private readonly looks = computed(() => [
    ...new Set(
      FRAMES.flatMap(({ views }) =>
        views[this.view()].map((piece) => piece.image),
      ),
    ),
  ]);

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

  /** The pictures the animation needs, besides the first frame. */
  private readonly moving = computed(() => {
    const names = this.wide()
      ? [...this.layers(), ...this.looks()]
      : PHONE_LAYERS;

    return names.map((name) => this.image(name));
  });
  protected readonly loaded = linkedSignal({
    source: this.moving,
    computation: () => 0,
  });
  protected readonly ready = computed(
    () => this.loaded() >= this.moving().length,
  );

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
      !this.ready() ||
      !this.onScreen().isVisible ||
      this.pageState() !== 'visible'
    ) {
      return;
    }

    this.step.update((step) => (step + 1) % FRAMES.length);
  }
}
