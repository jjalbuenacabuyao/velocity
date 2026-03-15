import { Editor } from '@_ui/editor/editor';
import { WorkspaceStore } from '@core/store';
import { User } from '@core/types';
import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
} from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { ProjectRepo, StatusRepo } from '@core/services';
import { PriorityLevelRepo } from '@core/services/priority-level-repo';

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
    Editor,
  ],
  templateUrl: './issue-form-dialog.html',
  styleUrl: './issue-form-dialog.css',
  providers: [provideNativeDateAdapter()],
})
export class IssueFormDialog {
  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly projectRepo = inject(ProjectRepo);
  private readonly statusRepo = inject(StatusRepo);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);

  private readonly availableTags = [
    'Bug',
    'Feature',
    'Enhancement',
    'Frontend',
    'Backend',
    'UI',
    'API',
    'Urgent',
  ];

  protected readonly selectedTags = signal<string[]>([]);
  protected readonly tagInputValue = signal('');
  protected readonly selectedAssignees = signal<User[]>([]);
  protected readonly assigneeInputValue = signal('');
  protected readonly selectedProjectId = signal<number | null>(null);
  protected readonly projects = computed(() => this.workspaceStore.workspace()?.projects ?? []);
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
  protected readonly assigneeOptions = computed(() => this.assigneesQuery.data() ?? []);
  protected readonly filteredAssigneeOptions = computed(() => {
    const query = this.assigneeInputValue().trim().toLowerCase();
    const selectedAssigneeIds = new Set(this.selectedAssignees().map((assignee) => assignee.id));

    return this.assigneeOptions().filter((assignee) => {
      if (selectedAssigneeIds.has(assignee.id)) return false;

      if (!query) return true;

      return this.getAssigneeLabel(assignee).toLowerCase().includes(query);
    });
  });
  protected readonly filteredTagOptions = computed(() => {
    const query = this.tagInputValue().trim().toLowerCase();

    return this.availableTags.filter((tag) => {
      const alreadySelected = this.selectedTags().includes(tag);
      if (alreadySelected) return false;

      if (!query) return true;
      return tag.toLowerCase().includes(query);
    });
  });
  private readonly initializeProjectSelection = effect(() => {
    const projects = this.projects();
    if (!projects.length) {
      if (this.selectedProjectId() !== null) this.selectedProjectId.set(null);
      return;
    }

    const selectedProjectId = this.selectedProjectId();
    const hasSelectedProject =
      !!selectedProjectId && projects.some((project) => project.id === selectedProjectId);
    if (!hasSelectedProject) {
      this.selectedProjectId.set(projects[0].id);
    }
  });
  private readonly syncAssigneesWithProjectMembers = effect(() => {
    const availableAssigneeIds = new Set(this.assigneeOptions().map((assignee) => assignee.id));

    this.selectedAssignees.update((prev) => {
      const next = prev.filter((assignee) => availableAssigneeIds.has(assignee.id));
      return next.length === prev.length ? prev : next;
    });
  });

  protected updateProjectSelection(projectId: number | null) {
    this.selectedProjectId.set(projectId);
  }

  protected updateTagInput(value: string) {
    this.tagInputValue.set(value);
  }

  protected updateAssigneeInput(value: string) {
    this.assigneeInputValue.set(value);
  }

  protected selectTag(event: MatAutocompleteSelectedEvent, input: HTMLInputElement) {
    const selectedTag = event.option.value as string;
    if (!selectedTag || this.selectedTags().includes(selectedTag)) return;

    this.selectedTags.update((prev) => [...prev, selectedTag]);
    this.tagInputValue.set('');
    input.value = '';
    event.option.deselect();
  }

  protected removeTag(tag: string) {
    this.selectedTags.update((prev) => prev.filter((selectedTag) => selectedTag !== tag));
  }

  protected selectAssignee(event: MatAutocompleteSelectedEvent, input: HTMLInputElement) {
    const selectedAssignee = event.option.value as User;
    if (!selectedAssignee) return;

    this.selectedAssignees.update((prev) => {
      if (prev.some((assignee) => assignee.id === selectedAssignee.id)) return prev;
      return [...prev, selectedAssignee];
    });

    this.assigneeInputValue.set('');
    input.value = '';
    event.option.deselect();
  }

  protected removeAssignee(assigneeId: number) {
    this.selectedAssignees.update((prev) => prev.filter((assignee) => assignee.id !== assigneeId));
  }

  protected getAssigneeLabel(user: User) {
    const fullName = `${user.firstName} ${user.lastName}`.trim();
    return fullName || user.email;
  }
}
