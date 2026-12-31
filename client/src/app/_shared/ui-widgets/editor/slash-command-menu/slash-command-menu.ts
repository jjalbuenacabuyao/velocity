import {
  afterRenderEffect,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { injectQuery, QueryClient } from '@tanstack/angular-query';
import '@ui-sdk/web/trigger-menu';
import type {
  TriggerDefinition,
  UiTriggerMenuElement,
} from '@ui-sdk/web/trigger-menu';
import { MentionableQuery } from '@core/queries/mentionable-query';
import { Mentionable, MentionScope } from '@_shared/types';
import {
  Editor,
  ExternalSlashMenu,
  SLASH_COMMAND_ICONS,
} from '@_shared/ui-widgets/editor/editor';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { contenteditableAdapter, toDomRange } from './contenteditable-adapter';

const fullName = ({ firstName, lastName }: Mentionable) =>
  `${firstName} ${lastName}`;

const toItems = (people: Mentionable[]) =>
  people.map((person) => ({ value: person.id, label: fullName(person) }));

/** Lists blocks to insert after `/`, and people to mention after `@`. */
@Component({
  selector: 'vel-slash-command-menu',
  imports: [NgIcon, UserAvatar],
  templateUrl: './slash-command-menu.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [{ provide: ExternalSlashMenu, useExisting: SlashCommandMenu }],
  viewProviders: [provideIcons(SLASH_COMMAND_ICONS)],
})
export class SlashCommandMenu implements ExternalSlashMenu {
  protected readonly editor = inject(Editor);
  private readonly queryClient = inject(QueryClient);
  private readonly mentionableQuery = inject(MentionableQuery);

  /** Without one, the text can't mention anyone. */
  readonly mentionScope = input<MentionScope>();

  private readonly menu =
    viewChild.required<ElementRef<UiTriggerMenuElement>>('menu');

  protected readonly trigger = signal('/');
  protected readonly fullName = fullName;

  protected readonly peopleQuery = injectQuery(() => {
    const scope = this.mentionScope();

    return {
      ...this.mentionableQuery.getMentionables(
        scope ?? { workspaceId: '', type: 'team', id: '' },
      ),
      enabled: scope !== undefined,
    };
  });

  private readonly triggers = computed(() => {
    const commands: TriggerDefinition = {
      char: '/',
      spaces: 2,
      items: this.editor.slashCommands.map(({ label }) => ({
        value: label,
        label,
      })),
    };
    const scope = this.mentionScope();
    if (!scope) return [commands];

    const people = this.peopleQuery.data();
    const mentions: TriggerDefinition = {
      char: '@',
      spaces: 4,
      pattern: /[\p{L}\p{N}\p{M}_\-.'’]/u,
      items: people
        ? toItems(people)
        : async () =>
            toItems(
              await this.queryClient.ensureQueryData(
                this.mentionableQuery.getMentionables(scope),
              ),
            ),
    };

    return [commands, mentions];
  });

  private readonly connectEditor = afterRenderEffect(() => {
    this.menu().nativeElement.editor = contenteditableAdapter(
      this.editor.surface(),
    );
  });

  private readonly connectTriggers = afterRenderEffect(() => {
    this.menu().nativeElement.triggers = this.triggers();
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

  protected onMatchChange(event: Event) {
    const { trigger } = (event as CustomEvent<{ trigger: string | null }>)
      .detail;
    if (trigger) this.trigger.set(trigger);
  }

  protected onItemSelect(event: Event) {
    event.preventDefault();

    const { value } = (event as CustomEvent<{ value: string }>).detail;
    const match = this.menu().nativeElement.api.getMatch();
    const range = match && toDomRange(this.editor.surface(), match);
    if (!range) return;

    if (match.trigger === '@') {
      const person = this.peopleQuery.data()?.find(({ id }) => id === value);
      if (person) this.editor.insertMention(value, fullName(person), range);
      return;
    }

    const command = this.editor.slashCommands.find(
      (candidate) => candidate.label === value,
    );
    if (command) this.editor.runSlashCommand(command, range);
  }
}
