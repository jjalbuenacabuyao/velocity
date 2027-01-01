import { Component, computed, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideListFilter,
  lucideMessageSquare,
  lucideX,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { ActivityField, Thread } from '@_shared/types';
import {
  activityFieldIconMapping,
  activityFieldLabelMapping,
} from '@_shared/utils';

/** What an entry in the feed is about. */
export type ActivityTopic = 'comment' | ActivityField;

type ThreadType = Thread['type'];

const THREADS_WITH: Record<ActivityField, readonly ThreadType[]> = {
  [ActivityField.Title]: ['issue', 'sprint'],
  [ActivityField.Description]: ['issue', 'sprint'],
  [ActivityField.Status]: ['issue', 'sprint'],
  [ActivityField.Assignee]: ['issue'],
  [ActivityField.PriorityLevel]: ['issue'],
  [ActivityField.StartDate]: ['issue', 'sprint'],
  [ActivityField.DueDate]: ['issue', 'sprint'],
  [ActivityField.Project]: ['issue'],
  [ActivityField.Sprint]: ['issue'],
  [ActivityField.Team]: ['issue'],
  [ActivityField.Tags]: ['issue'],
  [ActivityField.Created]: ['issue', 'sprint'],
  [ActivityField.Dependency]: ['issue'],
  [ActivityField.Capacity]: ['sprint'],
  [ActivityField.Issues]: ['sprint'],
  [ActivityField.Milestone]: ['issue'],
  [ActivityField.CustomField]: ['issue'],
};

type Option = { topic: ActivityTopic; label: string; icon: string };

const COMMENT_OPTION: Option = {
  topic: 'comment',
  label: 'Comments',
  icon: lucideMessageSquare,
};

function optionsFor(type: ThreadType): Option[] {
  const fields = Object.keys(THREADS_WITH)
    .map((key): ActivityField => Number(key))
    .filter((field) => THREADS_WITH[field].includes(type));

  return [
    COMMENT_OPTION,
    ...fields.map((field) => ({
      topic: field,
      label: activityFieldLabelMapping[field],
      icon: activityFieldIconMapping[field],
    })),
  ];
}

@Component({
  selector: 'vel-activity-filter',
  imports: [
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmTooltipImports,
    NgIcon,
  ],
  templateUrl: './activity-filter.html',
  host: { class: 'flex items-center' },
})
export class ActivityFilter {
  readonly threadType = input.required<ThreadType>();
  /** Everything is shown while this is empty. */
  readonly selected = model.required<ReadonlySet<ActivityTopic>>();

  protected readonly filterIcon = lucideListFilter;
  protected readonly clearIcon = lucideX;

  protected readonly options = computed(() => optionsFor(this.threadType()));

  private readonly selectedLabels = computed(() =>
    this.options()
      .filter(({ topic }) => this.selected().has(topic))
      .map(({ label }) => label),
  );
  protected readonly summary = computed(() => {
    const labels = this.selectedLabels();

    return labels.length > 1 ? `${labels.length} types` : labels[0];
  });
  protected readonly triggerLabel = computed(() => {
    const labels = this.selectedLabels();

    return labels.length > 0
      ? `Filter activity: ${labels.join(', ')}`
      : 'Filter activity';
  });

  protected toggle(topic: ActivityTopic) {
    this.selected.update((selected) => {
      const next = new Set(selected);
      if (!next.delete(topic)) next.add(topic);

      return next;
    });
  }

  protected clear() {
    this.selected.set(new Set());
  }
}
