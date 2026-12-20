import { Component, computed, inject, input } from '@angular/core';
import { ThemeStore } from '@_shared/ui-widgets/theme/theme';
import { SHOTS } from '../screens';

/** A screenshot of the app, in the visitor's theme. */
@Component({
  selector: 'vel-screenshot',
  templateUrl: './screenshot.html',
  styleUrl: './screenshot.css',
})
export class Screenshot {
  private readonly theme = inject(ThemeStore).theme;

  readonly name = input.required<keyof typeof SHOTS>();
  readonly alt = input.required<string>();

  protected readonly image = computed(() => this.capture(this.name()));

  /** The capture of the phone layout, if one was taken. */
  protected readonly narrow = computed(() => {
    const name = `${this.name()}-narrow`;

    return name in SHOTS ? this.capture(name as keyof typeof SHOTS) : null;
  });

  private capture(name: keyof typeof SHOTS) {
    return { src: `home/${this.theme()}/${name}.webp`, ...SHOTS[name] };
  }
}
