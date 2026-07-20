import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { toast } from '@spartan-ng/brain/sonner';
import { queryParams } from '@signality/core';
import { supabase } from '../libs/auth';

const RESEND_COOLDOWN_SECONDS = 30;

@Component({
  selector: 'vel-verify-email',
  imports: [HlmCardImports, HlmButtonImports, RouterLink],
  templateUrl: './verify-email.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerifyEmail implements OnDestroy {
  private readonly queryParams = queryParams<{ email?: string }>();

  readonly email = computed(() => this.queryParams().email ?? '');

  readonly isResending = signal(false);
  readonly cooldown = signal(0);
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  async resend() {
    const email = this.email();
    if (!email || this.isResending() || this.cooldown() > 0) return;

    this.isResending.set(true);

    const { error } = await supabase.auth.resend({ type: 'signup', email });

    this.isResending.set(false);

    if (error) {
      toast.error('Could not resend the confirmation email. Please try again.');
      return;
    }

    toast.success('Confirmation email sent.');
    this.startCooldown();
  }

  private startCooldown() {
    this.cooldown.set(RESEND_COOLDOWN_SECONDS);
    this.clearTimer();
    this.cooldownTimer = setInterval(() => {
      this.cooldown.update((value) => value - 1);
      if (this.cooldown() <= 0) this.clearTimer();
    }, 1000);
  }

  private clearTimer() {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }

  ngOnDestroy() {
    this.clearTimer();
  }
}
