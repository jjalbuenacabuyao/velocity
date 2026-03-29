import { WorkspaceStore } from '@core/store';
import { CreateIssueRequest, MinimalIssue, Tag, User } from '@core/types';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { form, FormField, required, validate } from '@angular/forms/signals';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
} from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { ActivatedRoute } from '@angular/router';
import { IssueRepo, ProjectRepo, StatusRepo, TagRepo } from '@core/services';
import { PriorityLevelRepo } from '@core/services/priority-level-repo';
import { MatDivider } from '@angular/material/divider';
import { Editor } from '@_shared/editor/editor';

@Component({
  selector: 'vel-issue-form-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatAutocompleteModule,
    MatChipsModule,
    MatIconModule,
    FormField,
    Editor,
    MatDivider,
  ],
  templateUrl: './issue-form-dialog.html',
  styleUrl: './issue-form-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideNativeDateAdapter()],
})
export class IssueFormDialog {
  private readonly route = inject(ActivatedRoute);
  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly projectRepo = inject(ProjectRepo);
  private readonly statusRepo = inject(StatusRepo);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly tagRepo = inject(TagRepo);
  private readonly issueRepo = inject(IssueRepo);
  private readonly queryClient = inject(QueryClient);
  private readonly dialogRef = inject(MatDialogRef<IssueFormDialog>);

  private readonly routeProjectId = Number(this.route.snapshot.paramMap.get('projectId'));

  protected readonly issueModel = signal({
    projectId: null as number | null,
    title: '',
    description: '',
    statusId: null as number | null,
    priorityLevelId: null as number | null,
    assigneeIds: [] as number[],
    startDate: null as Date | null,
    endDate: null as Date | null,
    tagIds: [] as number[],
  });
  protected readonly issueForm = form(this.issueModel, (schemaPath) => {
    required(schemaPath.projectId, { message: 'Project is required' });
    required(schemaPath.title, { message: 'Title is required' });
    required(schemaPath.statusId, { message: 'Status is required' });
    required(schemaPath.priorityLevelId, { message: 'Priority level is required' });
    validate(schemaPath.description, ({ value }) => {
      if (!this.getPlainText(value()).trim()) {
        return {
          kind: 'descriptionRequired',
          message: 'Description is required',
        };
      }

      return null;
    });
    validate(schemaPath.endDate, ({ value, valueOf }) => {
      const startDate = valueOf(schemaPath.startDate);
      const endDate = value();

      if (startDate && endDate && endDate.getTime() < startDate.getTime()) {
        return {
          kind: 'endBeforeStart',
          message: 'Due date must be on or after the start date.',
        };
      }

      return null;
    });
  });

  protected readonly tagInputValue = signal('');
  protected readonly assigneeInputValue = signal('');
  protected readonly projects = computed(() => this.workspaceStore.workspace()?.projects ?? []);
  private readonly selectedProjectId = computed(() => this.issueModel().projectId);
  private readonly selectedProject = computed(() => {
    const projectId = this.selectedProjectId();
    if (projectId === null) return null;

    return this.projects().find((project) => project.id === projectId) ?? null;
  });
  private readonly statusesQuery = injectQuery(() => {
    const selectedProjectId = this.selectedProjectId();

    return {
      queryKey: ['statuses', selectedProjectId],
      enabled: !!selectedProjectId,
      queryFn: () => this.statusRepo.getStatusesByProjectId(selectedProjectId!),
      staleTime: 5 * 60 * 1000,
    };
  });
  protected readonly statuses = computed(() => this.statusesQuery.data() ?? []);

  private readonly priorityLevelsQuery = injectQuery(() => {
    const selectedProjectId = this.selectedProjectId();

    return {
      queryKey: ['priority-levels', selectedProjectId],
      enabled: !!selectedProjectId,
      queryFn: () => this.priorityLevelRepo.getPriorityLevelsByProjectId(selectedProjectId!),
      staleTime: 5 * 60 * 1000,
    };
  });
  protected readonly priorityLevels = computed(() => this.priorityLevelsQuery.data() ?? []);
  private readonly assigneesQuery = injectQuery(() => {
    const selectedProjectId = this.selectedProjectId();

    return {
      queryKey: ['project-members', selectedProjectId],
      enabled: !!selectedProjectId,
      queryFn: () => this.projectRepo.getProjectmembers(selectedProjectId!),
      staleTime: 5 * 60 * 1000,
    };
  });
  private readonly tagsQuery = injectQuery(() => {
    const selectedProjectId = this.selectedProjectId();

    return {
      queryKey: ['tags', selectedProjectId],
      enabled: !!selectedProjectId,
      queryFn: () => this.tagRepo.getTagsByProjectId(selectedProjectId!),
      staleTime: 5 * 60 * 1000,
    };
  });

  protected readonly tagOptions = computed(() => this.tagsQuery.data() ?? []);
  protected readonly assigneeOptions = computed(() => this.assigneesQuery.data() ?? []);
  protected readonly selectedAssignees = computed(() => {
    const selectedAssigneeIds = new Set(this.issueModel().assigneeIds);
    return this.assigneeOptions().filter((assignee) => selectedAssigneeIds.has(assignee.id));
  });
  protected readonly selectedTags = computed(() => {
    const selectedTagIds = new Set(this.issueModel().tagIds);
    return this.tagOptions().filter((tag) => selectedTagIds.has(tag.id));
  });
  protected readonly filteredAssigneeOptions = computed(() => {
    const query = this.assigneeInputValue().trim().toLowerCase();
    const selectedAssigneeIds = new Set(this.issueModel().assigneeIds);

    return this.assigneeOptions().filter((assignee) => {
      if (selectedAssigneeIds.has(assignee.id)) return false;

      if (!query) return true;

      return this.getAssigneeLabel(assignee).toLowerCase().includes(query);
    });
  });
  protected readonly filteredTagOptions = computed(() => {
    const query = this.tagInputValue().trim().toLowerCase();
    const selectedTagIds = new Set(this.issueModel().tagIds);

    return this.tagOptions().filter((tag) => {
      if (selectedTagIds.has(tag.id)) return false;

      if (!query) return true;
      return tag.title.toLowerCase().includes(query);
    });
  });
  protected readonly createIssueMutation = injectMutation(() => ({
    mutationFn: (request: CreateIssueRequest) => this.issueRepo.createIssue(request),
    onSuccess: (issue: MinimalIssue) => {
      this.queryClient.setQueryData<MinimalIssue[]>(['issues', issue.projectId], (current = []) => {
        const existingIndex = current.findIndex((currentIssue) => currentIssue.id === issue.id);

        if (existingIndex === -1) {
          return [...current, issue];
        }

        const next = [...current];
        next[existingIndex] = issue;
        return next;
      });

      this.dialogRef.close(issue);
    },
  }));
  protected readonly submitError = computed(() => {
    const error = this.createIssueMutation.error();
    if (!error) return null;

    return error instanceof Error ? error.message : 'Unable to create issue.';
  });

  private readonly initializeProjectSelection = effect(() => {
    const projects = this.projects();
    if (!projects.length) {
      if (this.issueModel().projectId !== null) {
        this.issueModel.update((prev) => ({
          ...prev,
          projectId: null,
        }));
      }
      return;
    }

    const selectedProjectId = this.issueModel().projectId;
    const hasSelectedProject =
      !!selectedProjectId && projects.some((project) => project.id === selectedProjectId);
    if (!hasSelectedProject) {
      const preferredProjectId = projects.some((project) => project.id === this.routeProjectId)
        ? this.routeProjectId
        : projects[0].id;

      this.issueModel.update((prev) => ({
        ...prev,
        projectId: preferredProjectId,
      }));
    }
  });
  private readonly syncAssigneesWithProjectMembers = effect(() => {
    const availableAssigneeIds = new Set(this.assigneeOptions().map((assignee) => assignee.id));
    this.issueModel.update((prev) => {
      const nextAssigneeIds = prev.assigneeIds.filter((assigneeId) => availableAssigneeIds.has(assigneeId));
      return nextAssigneeIds.length === prev.assigneeIds.length
        ? prev
        : {
            ...prev,
            assigneeIds: nextAssigneeIds,
          };
    });
  });
  private readonly syncTagsWithProjectTags = effect(() => {
    const availableTagIds = new Set(this.tagOptions().map((tag) => tag.id));
    this.issueModel.update((prev) => {
      const nextTagIds = prev.tagIds.filter((tagId) => availableTagIds.has(tagId));
      return nextTagIds.length === prev.tagIds.length
        ? prev
        : {
            ...prev,
            tagIds: nextTagIds,
          };
    });
  });
  private readonly syncDefaultStatusSelection = effect(() => {
    const statuses = this.statuses();
    if (!statuses.length) return;
    const defaultStatusId = this.selectedProject()?.defaultStatusId ?? null;

    this.issueModel.update((prev) => {
      const hasSelectedStatus = prev.statusId !== null && statuses.some((status) => status.id === prev.statusId);
      const preferredStatusId =
        defaultStatusId !== null && statuses.some((status) => status.id === defaultStatusId)
          ? defaultStatusId
          : statuses[0].id;

      return hasSelectedStatus
        ? prev
        : {
            ...prev,
            statusId: preferredStatusId,
          };
    });
  });
  private readonly syncDefaultPriorityLevelSelection = effect(() => {
    const priorityLevels = this.priorityLevels();
    if (!priorityLevels.length) return;
    const defaultPriorityLevelId = this.selectedProject()?.defaultPriorityLevelId ?? null;

    this.issueModel.update((prev) => {
      const hasSelectedPriorityLevel =
        prev.priorityLevelId !== null &&
        priorityLevels.some((priorityLevel) => priorityLevel.id === prev.priorityLevelId);
      const preferredPriorityLevelId =
        defaultPriorityLevelId !== null &&
        priorityLevels.some((priorityLevel) => priorityLevel.id === defaultPriorityLevelId)
          ? defaultPriorityLevelId
          : priorityLevels[0].id;

      return hasSelectedPriorityLevel
        ? prev
        : {
            ...prev,
            priorityLevelId: preferredPriorityLevelId,
          };
    });
  });

  protected updateProjectSelection(projectId: number | null) {
    this.issueModel.update((prev) => ({
      ...prev,
      projectId,
      statusId: null,
      priorityLevelId: null,
      assigneeIds: [],
      tagIds: [],
    }));
  }

  protected updateDescription(description: string) {
    this.issueModel.update((prev) => ({
      ...prev,
      description,
    }));
  }

  protected updateTagInput(value: string) {
    this.tagInputValue.set(value);
  }

  protected updateAssigneeInput(value: string) {
    this.assigneeInputValue.set(value);
  }

  protected selectTag(event: MatAutocompleteSelectedEvent, input: HTMLInputElement) {
    const selectedTag = event.option.value as Tag;
    if (!selectedTag) return;

    this.issueModel.update((prev) => {
      if (prev.tagIds.includes(selectedTag.id)) return prev;

      return {
        ...prev,
        tagIds: [...prev.tagIds, selectedTag.id],
      };
    });

    this.tagInputValue.set('');
    input.value = '';
    event.option.deselect();
  }

  protected removeTag(tagId: number) {
    this.issueModel.update((prev) => ({
      ...prev,
      tagIds: prev.tagIds.filter((selectedTagId) => selectedTagId !== tagId),
    }));
  }

  protected selectAssignee(event: MatAutocompleteSelectedEvent, input: HTMLInputElement) {
    const selectedAssignee = event.option.value as User;
    if (!selectedAssignee) return;

    this.issueModel.update((prev) => {
      if (prev.assigneeIds.includes(selectedAssignee.id)) return prev;

      return {
        ...prev,
        assigneeIds: [...prev.assigneeIds, selectedAssignee.id],
      };
    });

    this.assigneeInputValue.set('');
    input.value = '';
    event.option.deselect();
  }

  protected removeAssignee(assigneeId: number) {
    this.issueModel.update((prev) => ({
      ...prev,
      assigneeIds: prev.assigneeIds.filter((selectedAssigneeId) => selectedAssigneeId !== assigneeId),
    }));
  }

  protected getAssigneeLabel(user: User) {
    const fullName = `${user.firstName} ${user.lastName}`.trim();
    return fullName || user.email;
  }

  protected createIssue(event: SubmitEvent) {
    event.preventDefault();

    if (this.issueForm().invalid()) {
      this.issueForm().markAsTouched();
      return;
    }

    const model = this.issueModel();
    if (
      model.projectId === null ||
      model.statusId === null ||
      model.priorityLevelId === null
    ) {
      this.issueForm().markAsTouched();
      return;
    }

    this.createIssueMutation.mutate({
      title: model.title.trim(),
      description: model.description,
      projectId: model.projectId,
      statusId: model.statusId,
      priorityLevelId: model.priorityLevelId,
      assigneeIds: [...model.assigneeIds],
      tagIds: [...model.tagIds],
      startDate: model.startDate?.toISOString() ?? null,
      endDate: model.endDate?.toISOString() ?? null,
    });
  }

  private getPlainText(html: string) {
    return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim();
  }
}
