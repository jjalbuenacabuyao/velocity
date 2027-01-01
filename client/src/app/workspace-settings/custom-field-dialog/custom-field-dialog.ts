import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import {
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  applyEach,
  form,
  FormField,
  FormRoot,
  maxLength,
  required,
  validate,
} from '@angular/forms/signals';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import { lucideGripVertical, lucidePlus, lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { CustomFieldMutation } from '@core/mutations';
import {
  CustomField,
  CustomFieldOptionRequest,
  CustomFieldType,
} from '@_shared/types';
import {
  colorMapping,
  COLORS,
  CUSTOM_FIELD_TYPES,
  customFieldTypeMeta,
  generateLexicographicalOrder,
} from '@_shared/utils';
import { showFormErrors } from '@_shared/utils/show-form-errors';
import { ColorSelect } from '@_shared/ui-widgets/color-select/color-select';
import { whitespace } from '@_shared/validators';

type FieldModel = {
  name: string;
  type: CustomFieldType;
  // An empty ID is an option the server doesn't have yet.
  options: Required<CustomFieldOptionRequest>[];
};

const MAX_OPTIONS = 100;

/** Adds a custom field to the workspace, or changes one. */
@Component({
  selector: 'vel-custom-field-dialog',
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    ColorSelect,
    FormField,
    FormRoot,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmPopoverImports,
    HlmSelectImports,
    NgIcon,
  ],
  templateUrl: './custom-field-dialog.html',
})
export class CustomFieldDialog {
  readonly workspaceId = input.required<string>();
  /** The order of the last field, which a new one goes after. */
  readonly lastOrder = input<string | null>(null);

  private readonly customFieldMutation = inject(CustomFieldMutation);
  private readonly dialog = viewChild.required(HlmDialog);

  protected readonly typeMeta = customFieldTypeMeta;
  protected readonly types = CUSTOM_FIELD_TYPES;
  protected readonly typeToString = (type: CustomFieldType) =>
    customFieldTypeMeta[type].label;
  protected readonly colorClass = colorMapping;
  protected readonly addIcon = lucidePlus;
  protected readonly removeIcon = lucideX;
  protected readonly gripIcon = lucideGripVertical;
  protected readonly maxOptions = MAX_OPTIONS;

  protected readonly field = signal<CustomField | null>(null);

  protected readonly model = signal<FieldModel>(this.startingModel(null));
  protected readonly form = form(
    this.model,
    (schema) => {
      required(schema.name, { message: 'Name is required' });
      whitespace(schema.name, { message: 'Name is required' });
      maxLength(schema.name, 255, { message: 'Name is too long' });
      validate(schema.options, ({ value, valueOf }) =>
        valueOf(schema.type) === 'select' && value().length === 0
          ? { kind: 'noOptions', message: 'Add at least one option' }
          : undefined,
      );
      applyEach(schema.options, (option) => {
        required(option.name, { message: 'Give each option a name' });
        whitespace(option.name, { message: 'Give each option a name' });
        maxLength(option.name, 255, { message: 'That name is too long' });
      });
    },
    {
      submission: {
        action: async () => this.save(),
        onInvalid: (form) => showFormErrors(form),
      },
    },
  );

  // Issues that have one of these lose it.
  protected readonly removedOptions = computed(() => {
    const kept = new Set(this.model().options.map(({ id }) => id));

    return (this.field()?.options ?? []).filter(({ id }) => !kept.has(id));
  });
  protected readonly removedNames = computed(() =>
    this.removedOptions()
      .map(({ name }) => name)
      .join(', '),
  );

  private readonly createMutation = injectMutation(() =>
    this.customFieldMutation.create(this.workspaceId()),
  );
  private readonly updateMutation = injectMutation(() =>
    this.customFieldMutation.update(this.workspaceId(), this.field()?.id ?? ''),
  );
  protected readonly isSaving = computed(
    () => this.createMutation.isPending() || this.updateMutation.isPending(),
  );

  open(field: CustomField | null = null) {
    this.field.set(field);
    this.form().reset(this.startingModel(field));
    this.dialog().open();
  }

  protected selectType(type: CustomFieldType | null | undefined) {
    if (!type) return;

    this.model.update((model) => ({
      ...model,
      type,
      options:
        type === 'select' && model.options.length === 0
          ? [this.newOption(0), this.newOption(1)]
          : model.options,
    }));
  }

  protected addOption() {
    this.model.update((model) => ({
      ...model,
      options: [...model.options, this.newOption(model.options.length)],
    }));
  }

  protected removeOption(index: number) {
    this.model.update((model) => ({
      ...model,
      options: model.options.filter((_, at) => at !== index),
    }));
  }

  protected reorderOptions({
    previousIndex,
    currentIndex,
  }: CdkDragDrop<unknown>) {
    this.model.update((model) => {
      const options = [...model.options];
      moveItemInArray(options, previousIndex, currentIndex);

      return { ...model, options };
    });
  }

  private save() {
    if (this.isSaving()) return;

    const { name, type, options } = this.model();
    const sent =
      type === 'select'
        ? options.map(({ id, ...option }) => (id ? { id, ...option } : option))
        : undefined;
    const close = { onSuccess: () => this.dialog().close() };

    if (this.field()) {
      this.updateMutation.mutate({ name, options: sent }, close);
      return;
    }

    this.createMutation.mutate(
      {
        name,
        type,
        options: sent,
        order: generateLexicographicalOrder(this.lastOrder(), null),
      },
      close,
    );
  }

  private startingModel(field: CustomField | null): FieldModel {
    return {
      name: field?.name ?? '',
      type: field?.type ?? 'text',
      options: field?.options.map((option) => ({ ...option })) ?? [],
    };
  }

  private newOption(index: number) {
    return { id: '', name: '', color: COLORS[(index * 3) % COLORS.length] };
  }
}
