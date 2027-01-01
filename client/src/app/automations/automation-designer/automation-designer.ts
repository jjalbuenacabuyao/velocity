import {
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
  MutationObserver,
  QueryClient,
} from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideCircleCheck,
  lucideCloud,
  lucideEllipsis,
  lucideFlaskConical,
  lucideLock,
  lucideShieldCheck,
  lucideTrash2,
  lucideTriangleAlert,
  lucideUsers,
} from '@ng-icons/lucide';
import { queryParams } from '@signality/core';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { AutomationMutation } from '@core/mutations';
import { AutomationQuery } from '@core/queries';
import { injectManagedTeams } from '@core/permissions/managed-teams';
import { injectPageTitle } from '@core/navigation/page-title';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { CreateAutomationRequest } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { NotFound } from '../../not-found/not-found';
import {
  newTrigger,
  runsOn,
  templateById,
  toneClasses,
  triggerOption,
  untitledName,
} from '../automation-catalog';
import { injectWorkspaceRefs } from '../workspace-refs';
import { DeleteAutomationAlertDialog } from '../delete-automation-alert-dialog/delete-automation-alert-dialog';
import { FlowDraft, Snapshot, TOP } from './flow-draft';
import { FlowDrawer } from './flow-drawer/flow-drawer';
import { FlowSteps } from './flow-steps/flow-steps';
import { RunHistory } from './run-history/run-history';
import { TestRunDialog } from './test-run-dialog/test-run-dialog';
import { TriggerCard } from './trigger-card/trigger-card';

type Tab = 'designer' | 'runs';
type Audience = 'team' | 'me';

/** How long the flow rests before it saves itself. */
const AUTOSAVE_DELAY = 600;

/**
 * Builds an automation the way a flow designer does: the trigger on top, then
 * cards joined by arrows, conditions splitting into "If yes" and "If no".
 */
@Component({
  selector: 'vel-automation-designer',
  imports: [
    RouterLink,
    NgIcon,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmPopoverImports,
    HlmSelectImports,
    HlmSkeletonImports,
    HlmSwitchImports,
    HlmTabsImports,
    HlmTooltipImports,
    UserAvatar,
    NotFound,
    DeleteAutomationAlertDialog,
    FlowDrawer,
    FlowSteps,
    RunHistory,
    TestRunDialog,
    TriggerCard,
  ],
  templateUrl: './automation-designer.html',
  styleUrl: './automation-designer.css',
  providers: [
    FlowDraft,
    provideIcons({
      lucideArrowLeft,
      lucideCircleCheck,
      lucideCloud,
      lucideEllipsis,
      lucideFlaskConical,
      lucideLock,
      lucideShieldCheck,
      lucideTrash2,
      lucideTriangleAlert,
      lucideUsers,
    }),
  ],
})
export class AutomationDesigner {
  readonly workspaceId = input.required<string>();
  /** "new" while a new automation is being built. */
  readonly automationId = input.required<string>();

  protected readonly draft = inject(FlowDraft);
  private readonly router = inject(Router);
  private readonly queryClient = inject(QueryClient);
  private readonly automationQuery = inject(AutomationQuery);
  private readonly automationMutation = inject(AutomationMutation);
  protected readonly lookups = injectWorkspaceRefs();
  protected readonly managed = injectManagedTeams();
  private readonly urlParams = queryParams<{
    template?: string;
    teamId?: string;
  }>();

  private readonly testDialog = viewChild(TestRunDialog);
  private readonly canvas = viewChild<ElementRef<HTMLElement>>('canvas');

  protected readonly top = TOP;
  protected readonly tab = signal<Tab>('designer');
  protected readonly selectedRunId = signal<string | null>(null);

  protected readonly isNew = computed(() => this.automationId() === 'new');

  protected readonly query = injectQuery(() => ({
    ...this.automationQuery.getAutomation(
      this.workspaceId(),
      this.automationId(),
    ),
    enabled: !this.isNew(),
  }));
  protected readonly automation = this.query.data;

  /** The names taken, so a new one can be "Untitled" with the next number. */
  private readonly listQuery = injectQuery(() => ({
    ...this.automationQuery.getAutomations(this.workspaceId()),
    enabled: this.isNew(),
  }));

  /** The flow saves itself as it is edited, whenever it has no problems. */
  protected readonly autosave = computed(
    () => this.loaded() !== null && !this.draft.readonly(),
  );
  /** The flow that last failed to save, which isn't tried again unchanged. */
  private readonly refused = signal<string | null>(null);

  protected readonly canEdit = computed(() =>
    this.isNew()
      ? this.lookups.teams().length > 0
      : !!this.automation()?.canEdit,
  );

  /**
   * A team can be moved to only if the user runs it too. A personal automation
   * may be in any team they are in.
   */
  protected readonly teamChoices = computed(() => {
    if (this.draft.personal()) return this.lookups.teams();
    const managed = this.managed.teams() ?? [];
    const current = this.draft.teamId();
    if (!current || managed.some((team) => team.id === current)) return managed;
    const team = this.lookups.teams().find((t) => t.id === current);

    return team ? [team, ...managed] : managed;
  });

  protected readonly teamLabel = (id: string) =>
    this.lookups.teamName(id) ?? '';

  private readonly managesTeam = computed(() => {
    const teamId = this.draft.teamId();

    return (
      !teamId ||
      this.managed.teams() === undefined ||
      this.managed.canManage(teamId)
    );
  });

  protected readonly audience = computed<Audience>(() =>
    this.draft.personal() ? 'me' : 'team',
  );
  protected readonly audienceLabel = (audience: Audience) =>
    audience === 'me' ? 'Only me' : 'Everyone in the team';
  protected readonly audienceIcon = (audience: Audience) =>
    audience === 'me' ? 'lucideLock' : 'lucideUsers';
  protected readonly audienceChoices = computed(() => [
    {
      value: 'team' as const,
      description: this.managesTeam()
        ? 'The team sees it, and anyone’s changes set it off.'
        : 'For the team’s leads and workspace admins to set up.',
      disabled: !this.managesTeam(),
    },
    {
      value: 'me' as const,
      description:
        'Nobody else sees it. What you do, and your own issues, set it off.',
      disabled: false,
    },
  ]);
  protected readonly triggerOption = computed(() =>
    triggerOption(this.draft.trigger().type),
  );
  protected readonly tone = computed(
    () => toneClasses[this.triggerOption().tone],
  );

  protected readonly loaded = signal<string | null>(null);

  private readonly createMutation = injectMutation(() =>
    this.automationMutation.create(this.workspaceId()),
  );
  private readonly updateMutation = injectMutation(() =>
    this.automationMutation.update(this.workspaceId(), this.automationId()),
  );
  protected readonly testMutation = injectMutation(() =>
    this.automationMutation.test(this.workspaceId(), this.automationId()),
  );

  protected readonly saving = computed(
    () => this.createMutation.isPending() || this.updateMutation.isPending(),
  );

  /** What the autosave is doing, for the toolbar to say. */
  protected readonly saveStatus = computed(() => {
    if (this.saving()) return 'saving';
    if (!this.draft.dirty()) return 'saved';
    if (this.draft.problems().length > 0) return 'blocked';
    if (JSON.stringify(this.draft.snapshot()) === this.refused()) {
      return 'refused';
    }

    return 'pending';
  });

  private readonly syncRefs = effect(() => {
    this.draft.refs.set(this.lookups.refs());
  });

  private readonly syncManagesTeam = effect(() => {
    this.draft.managesTeam.set(this.managesTeam());
  });

  private readonly syncMode = effect(() => {
    this.draft.mode.set(this.canEdit() ? 'edit' : 'view');
  });

  /**
   * Fills the draft once per automation, so a refetch never drops edits. The
   * one this page just created is in the draft already.
   */
  private readonly loadAutomation = effect(() => {
    const automation = this.automation();
    if (!automation || untracked(this.loaded) === automation.id) return;

    untracked(() => {
      this.draft.load(automation);
      this.loaded.set(automation.id);
    });
  });

  /** A new automation starts from its template, once the workspace is known. */
  private readonly startNew = effect(() => {
    if (!this.isNew() || !this.lookups.ready()) return;
    const teams = this.managed.teams();
    const taken = this.listQuery.data();
    if (teams === undefined || taken === undefined) return;
    if (untracked(this.loaded) === 'new') return;

    const params = this.urlParams();
    const template = templateById(params.template);
    const built = template?.build(this.lookups.refs());
    const joined = this.lookups.teams();
    const teamId =
      joined.find((team) => team.id === params.teamId)?.id ??
      teams[0]?.id ??
      joined[0]?.id ??
      null;

    untracked(() => {
      this.draft.load({
        name:
          template?.name ??
          untitledName(taken.map((automation) => automation.name)),
        teamId,
        // All that someone who doesn't run the team may make.
        personal: teamId !== null && !this.managed.canManage(teamId),
        // It saves while it is being built, so it runs only once turned on.
        enabled: false,
        trigger: built?.trigger ?? newTrigger('issue.created'),
        steps: built?.steps ?? [],
      });
      // A new flow is unsaved however little it holds.
      this.draft.markSaved({ ...this.draft.snapshot(), name: '' });
      // A blank one starts with choosing what sets it off.
      if (!template) this.draft.show('trigger');
      this.loaded.set('new');
    });
  });

  /** Each edit restarts the wait; a flow with problems waits to be fixed. */
  private readonly autosaveDraft = effect((onCleanup) => {
    if (!this.autosave() || this.draft.readonly() || this.saving()) return;
    const snapshot = JSON.stringify(this.draft.snapshot());
    if (!this.draft.dirty() || this.draft.problems().length > 0) return;
    if (snapshot === this.refused()) return;

    const timer = setTimeout(() => this.save({ quiet: true }), AUTOSAVE_DELAY);
    onCleanup(() => clearTimeout(timer));
  });

  /** Leaving before the wait is over still saves what was built. */
  private readonly flushOnLeave = inject(DestroyRef).onDestroy(() => {
    if (!this.autosave() || this.saving()) return;
    if (!this.draft.dirty() || this.draft.problems().length > 0) return;

    const request = this.requestFrom(this.draft.snapshot());
    if (this.isNew()) {
      new MutationObserver(
        this.queryClient,
        this.automationMutation.create(this.workspaceId()),
      ).mutate(request);
    } else {
      new MutationObserver(
        this.queryClient,
        this.automationMutation.update(this.workspaceId(), this.automationId()),
      ).mutate(request);
    }
  });

  /** A flow wider than the screen opens on its middle, where the trigger is. */
  private readonly centerCanvas = afterRenderEffect(() => {
    const canvas = this.canvas()?.nativeElement;
    if (!canvas || !this.loaded()) return;

    canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
  });

  /** The drawer narrows the canvas from one side; what was in the middle stays. */
  private readonly keepCanvasMiddle = afterRenderEffect((onCleanup) => {
    const canvas = this.canvas()?.nativeElement;
    if (!canvas) return;

    let width = canvas.clientWidth;
    const observer = new ResizeObserver(() => {
      canvas.scrollLeft += (width - canvas.clientWidth) / 2;
      width = canvas.clientWidth;
    });
    observer.observe(canvas);
    onCleanup(() => observer.disconnect());
  });

  private readonly syncPageTitle = injectPageTitle(() => {
    const name = this.draft.name().trim();

    return name ? `${name} | Automations` : 'Automations';
  });

  protected rename(value: string) {
    this.draft.name.set(value);
  }

  private requestFrom(snapshot: Snapshot): CreateAutomationRequest {
    return {
      name: snapshot.name.trim(),
      teamId: snapshot.teamId!,
      personal: snapshot.personal,
      enabled: snapshot.enabled,
      trigger: snapshot.trigger,
      steps: snapshot.steps,
    };
  }

  /** Saves the flow; `quiet` is an autosave, which only speaks up to fail. */
  protected async save({ quiet = false } = {}): Promise<string | null> {
    const problems = this.draft.problems();
    if (problems.length > 0) {
      toast.error('The automation has problems to fix first', {
        description: problems[0].message,
      });

      return null;
    }

    const sent = this.draft.snapshot();
    const request = this.requestFrom(sent);

    try {
      if (this.isNew()) {
        const created = await this.createMutation.mutateAsync(request);
        this.draft.markSaved(sent);
        this.loaded.set(created.id);
        if (!quiet) toast.success('Automation saved');
        await this.router.navigate(
          ['/workspaces', this.workspaceId(), 'automations', created.id],
          { replaceUrl: true },
        );

        return created.id;
      }

      await this.updateMutation.mutateAsync(request);
      this.draft.markSaved(sent);
      if (!quiet) toast.success('Automation saved');

      return this.automationId();
    } catch (error) {
      this.refused.set(JSON.stringify(sent));
      toast.error('Couldn’t save the automation', {
        description: apiErrorMessage(error),
      });

      return null;
    }
  }

  /** An automation that exists turns on and off at once, as in a flow list. */
  protected async setEnabled(enabled: boolean) {
    if (this.isNew()) {
      this.draft.enabled.set(enabled);

      return;
    }

    try {
      await this.updateMutation.mutateAsync({ enabled });
      this.draft.markEnabledSaved(enabled);
      toast.success(enabled ? 'Automation turned on' : 'Automation turned off');
    } catch (error) {
      this.draft.enabled.set(!enabled);
      toast.error('Couldn’t change it', {
        description: apiErrorMessage(error),
      });
    }
  }

  protected readonly runsOn = computed(() => runsOn(this.draft.trigger().type));

  /** A test runs what is saved, so unsaved changes are saved first. */
  protected async test() {
    if (this.draft.dirty() || this.isNew()) {
      const saved = await this.save({ quiet: true });
      if (!saved) return;
    }

    if (this.runsOn() === 'nothing') {
      await this.runTest(null);
    } else {
      this.testDialog()?.open();
    }
  }

  protected async runTest(id: string | null) {
    const subject =
      id === null
        ? {}
        : this.runsOn() === 'sprint'
          ? { sprintId: id }
          : { issueId: id };
    try {
      const run = await this.testMutation.mutateAsync(subject);
      this.testDialog()?.close();
      this.selectedRunId.set(run.id);
      this.tab.set('runs');
      if (run.status === 'succeeded') toast.success('Test run succeeded');
      else if (run.status === 'failed') {
        toast.error('Test run failed', { description: run.error });
      } else toast.info('Test run skipped', { description: run.error });
    } catch (error) {
      toast.error('Couldn’t run the test', {
        description: apiErrorMessage(error),
      });
    }
  }

  protected goToProblem(stepId: string | null) {
    if (!stepId) return;
    this.tab.set('designer');
    this.draft.open(stepId);
    requestAnimationFrame(() =>
      document
        .getElementById(this.draft.nodeId(stepId))
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }

  protected deleted() {
    this.router.navigate(['/workspaces', this.workspaceId(), 'automations']);
  }
}
