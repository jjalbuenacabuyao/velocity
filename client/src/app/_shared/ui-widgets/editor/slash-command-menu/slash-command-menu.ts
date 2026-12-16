import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import '@ui-sdk/web/trigger-menu';
import type { UiTriggerMenuElement } from '@ui-sdk/web/trigger-menu';
import {
  Editor,
  ExternalSlashMenu,
  SLASH_COMMAND_ICONS,
} from '@_shared/ui-widgets/editor/editor';
import { contenteditableAdapter, toDomRange } from './contenteditable-adapter';

/**
 * The `/` menu of a `vel-editor`, built on ui-sdk's TriggerMenu. Project it into
 * the editor and it takes over from the built-in menu, running the same
 * commands.
 */
@Component({
  selector: 'vel-slash-command-menu',
  imports: [NgIcon],
  templateUrl: './slash-command-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [{ provide: ExternalSlashMenu, useExisting: SlashCommandMenu }],
  viewProviders: [provideIcons(SLASH_COMMAND_ICONS)],
})
export class SlashCommandMenu implements ExternalSlashMenu {
  protected readonly editor = inject(Editor);

  private readonly menu =
    viewChild.required<ElementRef<UiTriggerMenuElement>>('menu');

  private readonly connectMenu = afterRenderEffect(() => {
    const menu = this.menu().nativeElement;

    menu.editor = contenteditableAdapter(this.editor.surface());
    // Two words, so "/heading 1" still matches.
    menu.triggers = [{ char: '/', spaces: 2 }];
  });

  isOpen() {
    return this.menu().nativeElement.api.isOpen();
  }

  dismiss() {
    // ui-sdk only dismisses a match for an Escape that reaches `document`
    // (`api.close()` lets the next keystroke reopen it), so replay it there.
    this.editor.surface().ownerDocument.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  protected onItemSelect(event: Event) {
    // The choice runs a command; no text is inserted.
    event.preventDefault();

    const { value } = (event as CustomEvent<{ value: string }>).detail;
    const match = this.menu().nativeElement.api.getMatch();
    const command = this.editor.slashCommands.find(
      (candidate) => candidate.label === value,
    );
    if (!match || !command) return;

    const range = toDomRange(this.editor.surface(), match);
    if (range) this.editor.runSlashCommand(command, range);
  }
}
