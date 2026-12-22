import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  untracked,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { RunStatus } from '@_shared/types';
import {
  stepOption,
  toneClasses,
  triggerOption,
} from '../../automation-catalog';
import { injectWorkspaceRefs } from '../../workspace-refs';
import { ActionEditor } from '../action-editor/action-editor';
import { ConditionEditor } from '../condition-editor/condition-editor';
import { FlowDraft } from '../flow-draft';
import { stepSummary, triggerSummary } from '../flow-summary';
import { TriggerEditor } from '../trigger-editor/trigger-editor';

const runStatusLabels: Record<RunStatus, string> = {
  succeeded: 'Succeeded',
  failed: 'Failed',
  skipped: 'Skipped',
};

/**
 * The details of the node chosen in the flow, beside it. The flow stays usable
 * while it is open, so it is a dialog that isn't modal.
 */
@Component({
  selector: 'vel-flow-drawer',
  imports: [
    NgIcon,
    HlmButtonImports,
    ActionEditor,
    ConditionEditor,
    TriggerEditor,
  ],
  templateUrl: './flow-drawer.html',
  styleUrl: './flow-drawer.css',
  providers: [provideIcons({ lucideX })],
  host: {
    class: 'flex flex-col',
    '[hidden]': '!shown()',
    '(keydown.escape)': 'dismiss($event)',
  },
})
export class FlowDrawer {
  protected readonly draft = inject(FlowDraft);
  private readonly lookups = injectWorkspaceRefs();
  private readonly injector = inject(Injector);

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly closeButton =
    viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  protected readonly titleId = `${this.draft.drawerId}-title`;

  protected readonly step = computed(() => {
    const id = this.draft.selected();

    return id && id !== 'trigger' ? this.draft.find(id) : null;
  });
  protected readonly isTrigger = computed(
    () => this.draft.selected() === 'trigger',
  );
  protected readonly shown = computed(() => this.isTrigger() || !!this.step());

  protected readonly heading = computed(() => {
    const step = this.step();
    if (step) {
      const option = stepOption(step.kind);

      return {
        eyebrow: step.kind === 'condition' ? 'Condition' : 'Action',
        title: option.label,
        icon: option.icon,
        tone: toneClasses[option.tone],
      };
    }
    const option = triggerOption(this.draft.trigger().type);

    return {
      eyebrow: 'Trigger',
      title: option.label,
      icon: option.icon,
      tone: toneClasses[option.tone],
    };
  });

  protected readonly summary = computed(() => {
    const step = this.step();

    return step
      ? stepSummary(step, this.lookups)
      : triggerSummary(
          this.draft.trigger(),
          this.lookups.teamName(this.draft.teamId()),
        );
  });

  protected readonly problems = computed(() => {
    if (this.draft.readonly()) return [];
    const id = this.draft.selected();

    return this.draft
      .problems()
      .filter((problem) => problem.stepId === id)
      .map((problem) => problem.message);
  });

  protected readonly result = computed(() => {
    const step = this.step();

    return step ? this.draft.results().get(step.id) : undefined;
  });
  protected readonly runStatusLabels = runStatusLabels;

  /**
   * Opening it moves the focus in, as does choosing another node while it is
   * open, so the keyboard reaches what was chosen.
   */
  private readonly openAndFocus = afterRenderEffect(() => {
    this.draft.chosen();
    const dialog = this.dialog()?.nativeElement;
    if (!dialog) return;

    untracked(() => {
      if (!dialog.open) dialog.show();
      else this.closeButton()?.nativeElement.focus({ preventScroll: true });
    });
  });

  /** Closing gives the focus back to the node it showed. */
  close() {
    const id = this.draft.selected();
    this.draft.show(null);
    if (!id) return;

    afterNextRender(
      () =>
        document
          .getElementById(this.draft.nodeId(id))
          ?.querySelector('button')
          ?.focus(),
      { injector: this.injector },
    );
  }

  protected dismiss(event: Event) {
    if (event.defaultPrevented) return;
    event.preventDefault();
    this.close();
  }
}
