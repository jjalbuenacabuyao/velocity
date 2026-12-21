import {
  Component,
  computed,
  inject,
  InjectionToken,
  input,
} from '@angular/core';
import { ThemeStore } from '@_shared/ui-widgets/theme/theme';

/** The screenshots a page shows: their folder in public/, and their sizes. */
export type ScreenshotSet = {
  folder: string;
  shots: Record<string, { width: number; height: number }>;
};

export const SCREENSHOTS = new InjectionToken<ScreenshotSet>('screenshots');

/** A screenshot of the app, in the visitor's theme. */
@Component({
  selector: 'vel-screenshot',
  templateUrl: './screenshot.html',
  styleUrl: './screenshot.css',
})
export class Screenshot {
  private readonly theme = inject(ThemeStore).theme;
  private readonly set = inject(SCREENSHOTS);

  readonly name = input.required<string>();
  readonly alt = input.required<string>();

  protected readonly image = computed(() => this.capture(this.name()));

  /** The capture of the phone layout, if one was taken. */
  protected readonly narrow = computed(() => {
    const name = `${this.name()}-narrow`;

    return name in this.set.shots ? this.capture(name) : null;
  });

  private capture(name: string) {
    return {
      src: `${this.set.folder}/${this.theme()}/${name}.webp`,
      ...this.set.shots[name],
    };
  }
}
