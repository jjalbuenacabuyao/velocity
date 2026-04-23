import {
  ConnectedPosition,
  FlexibleConnectedPositionStrategy,
  Overlay,
  OverlayRef,
} from '@angular/cdk/overlay';
import { ComponentPortal, ComponentType } from '@angular/cdk/portal';
import { inject, Injectable, Injector, StaticProvider } from '@angular/core';
import { EventInput } from '@fullcalendar/core';
import { EventImpl } from '@fullcalendar/core/internal';
import { WorklogForm } from './worklog-form/worklog-form';
import {
  WorklogDraftPatch,
  WORKLOG_FORM_DATA,
  WORKLOG_FORM_UPDATE,
  WORKLOG_POPOVER_CAN_MANAGE,
  WORKLOG_POPOVER_CLOSE,
  WORKLOG_POPOVER_DATA,
  WORKLOG_POPOVER_DUPLICATE,
  WORKLOG_POPOVER_EDIT,
  WORKLOG_POPOVER_REPOSITION,
  WorklogPopoverCloseResult,
} from './injection-tokens';
import { WorklogPopover } from './worklog-popover/worklog-popover';

const POPOVER_POSITIONS: ConnectedPosition[] = [
  { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetX: 8 },
  { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top', offsetX: -8 },
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
  { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 8 },
  { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -8 },
];

export type WorklogDetailsPopoverConfig = {
  canManage: boolean;
  openForm: (workLog: EventInput, sourceElement: HTMLElement) => void;
  duplicate?: (workLog: EventInput) => void;
};

export type WorklogFormPopoverConfig = {
  updateDraft: (patch: WorklogDraftPatch) => void;
  onClose: (result?: WorklogPopoverCloseResult) => void;
  reposition: () => void;
};

@Injectable()
export class WorklogCalendarPopoverService {
  private readonly overlay = inject(Overlay);
  private readonly injector = inject(Injector);
  private overlayRef: OverlayRef | null = null;
  private popoverPositionStrategy: FlexibleConnectedPositionStrategy | null = null;
  private activePopoverEventId: string | null = null;

  openWorkLogDetailsPopover(
    event: EventImpl,
    sourceElement: HTMLElement,
    config: WorklogDetailsPopoverConfig,
    positions?: ConnectedPosition[],
  ) {
    const providers: StaticProvider[] = [
      { provide: WORKLOG_POPOVER_DATA, useValue: event },
      { provide: WORKLOG_POPOVER_CAN_MANAGE, useValue: config.canManage },
    ];

    if (config.canManage) {
      providers.push({
        provide: WORKLOG_POPOVER_EDIT,
        useValue: () => {
          this.closePopover();
          config.openForm(this.toWorkLogInput(event), sourceElement);
        },
      });

      if (config.duplicate) {
        providers.push({
          provide: WORKLOG_POPOVER_DUPLICATE,
          useValue: () => {
            this.closePopover();
            config.duplicate?.(this.toWorkLogInput(event));
          },
        });
      }
    }

    this.openPopover(sourceElement, WorklogPopover, providers, undefined, String(event.id), positions);
  }

  openWorkLogFormPopover(
    workLog: EventInput,
    sourceElement: HTMLElement,
    config: WorklogFormPopoverConfig,
    positions?: ConnectedPosition[],
  ) {
    const closeFn = (result?: WorklogPopoverCloseResult) => {
      config.onClose(result);
      this.closePopover();
    };

    this.openPopover(
      sourceElement,
      WorklogForm,
      [
        { provide: WORKLOG_FORM_DATA, useValue: workLog },
        { provide: WORKLOG_FORM_UPDATE, useValue: config.updateDraft },
        { provide: WORKLOG_POPOVER_REPOSITION, useValue: config.reposition },
      ],
      closeFn,
      String(workLog.id),
      positions,
    );
  }

  repositionPopover(sourceElement?: HTMLElement) {
    if (!this.overlayRef) return;

    if (sourceElement) {
      this.popoverPositionStrategy?.setOrigin(sourceElement);
    }

    queueMicrotask(() => this.overlayRef?.updatePosition());
  }

  closePopover() {
    this.overlayRef?.dispose();
    this.overlayRef = null;
    this.popoverPositionStrategy = null;
    this.activePopoverEventId = null;
  }

  isConnectedToEvent(eventId: string) {
    return !!this.overlayRef && this.activePopoverEventId === eventId;
  }

  private toWorkLogInput(event: EventImpl): EventInput {
    return {
      id: event.id,
      title: event.title,
      start: event.startStr || event.start?.toISOString(),
      end: event.endStr || event.end?.toISOString(),
      allDay: event.allDay,
      extendedProps: { ...event.extendedProps },
    };
  }

  private openPopover<T>(
    sourceElement: HTMLElement,
    component: ComponentType<T>,
    extraProviders: StaticProvider[],
    closeOverride?: (result?: WorklogPopoverCloseResult) => void,
    connectedEventId?: string,
    positions?: ConnectedPosition[],
  ) {
    this.closePopover();

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(sourceElement)
      .withFlexibleDimensions(false)
      .withPush(true)
      .withViewportMargin(24)
      .withPositions(positions ?? POPOVER_POSITIONS);

    const overlayRef = this.overlay.create({
      positionStrategy,
      hasBackdrop: true,
      backdropClass: 'bg-transparent',
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      disposeOnNavigation: true,
    });

    this.overlayRef = overlayRef;
    this.popoverPositionStrategy = positionStrategy;
    this.activePopoverEventId = connectedEventId ?? null;

    const closeFn = closeOverride ?? (() => this.closePopover());

    overlayRef.backdropClick().subscribe(() => closeFn({ action: 'cancel' }));
    overlayRef.keydownEvents().subscribe((event) => {
      if (event.key === 'Escape') closeFn({ action: 'cancel' });
    });

    const portalInjector = Injector.create({
      parent: this.injector,
      providers: [...extraProviders, { provide: WORKLOG_POPOVER_CLOSE, useValue: closeFn }],
    });

    overlayRef.attach(new ComponentPortal(component, null, portalInjector));
    queueMicrotask(() => overlayRef.updatePosition());
  }
}
