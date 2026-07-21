import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

@Component({
  selector: 'vel-user-avatar',
  imports: [],
  templateUrl: './user-avatar.html',
  styleUrl: './user-avatar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex items-center justify-content-center h-fit'
  },
})
export class UserAvatar {
  readonly user = input.required<{
    firstName: string;
    lastName: string;
    thumbnail?: string | null;
  }>();
  readonly size = input<'sm' | 'md' | 'lg'>('sm');

  protected readonly initials = computed(() => {
    const { firstName, lastName } = this.user();
    return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
  });

  // Deterministic per-person hue so avatars stay color-stable across
  // sessions without storing a color on the user record.
  protected readonly hue = computed(() => {
    const name = `${this.user().firstName}${this.user().lastName}`;
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) % 360;
    }
    return hash;
  });
}
