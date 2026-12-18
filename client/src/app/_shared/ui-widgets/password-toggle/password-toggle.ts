import {
  ChangeDetectionStrategy,
  Component,
  input,
  model,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideEye, lucideEyeOff } from '@ng-icons/lucide';
import { HlmInputGroupButton } from '@spartan-ng/helm/input-group';

let nextId = 0;

@Component({
  selector: 'vel-password-toggle',
  imports: [NgIcon, HlmInputGroupButton],
  templateUrl: './password-toggle.html',
  styleUrl: './password-toggle.css',
  providers: [provideIcons({ lucideEye, lucideEyeOff })],
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordToggle {
  readonly visible = model(false);
  readonly label = input('Show password');

  protected readonly warningId = `vel-password-toggle-warning-${nextId++}`;
}
