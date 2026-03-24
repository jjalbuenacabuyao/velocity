import { inject, Injectable } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { IssueRepo, ProjectRepo, StatusRepo, TagRepo } from '@core/services';
import { PriorityLevelRepo } from '@core/services/priority-level-repo';

@Injectable({
  providedIn: 'root',
})
export class Queries {
  private readonly issueRepo = inject(IssueRepo);
  private readonly projectRepo = inject(ProjectRepo);
  private readonly statusRepo = inject(StatusRepo);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly tagRepo = inject(TagRepo);

  private readonly staleTime = 5 * 60 * 1000; // 5 minutes

  getIssuesQueryKey(projectId: number) {
    return ['issues', projectId];
  }

  issuesQuery(projectId: number) {
    return injectQuery(() => ({
      queryKey: this.getIssuesQueryKey(projectId),
      queryFn: () => this.issueRepo.getIssuesByProjectId(projectId),
    }));
  }

  statusesQuery(projectId: number) {
    return injectQuery(() => ({
      queryKey: ['statuses', projectId],
      queryFn: () => this.statusRepo.getStatusesByProjectId(projectId),
      staleTime: this.staleTime,
    }));
  }

  priorityLevelsQuery(projectId: number) {
    return injectQuery(() => ({
      queryKey: ['priority-levels', projectId],
      queryFn: () => this.priorityLevelRepo.getPriorityLevelsByProjectId(projectId),
      staleTime: this.staleTime,
    }));
  }

  tagsQuery(projectId: number) {
    return injectQuery(() => {
      return {
        queryKey: ['tags', projectId],
        queryFn: () => this.tagRepo.getTagsByProjectId(projectId),
        staleTime: this.staleTime,
      };
    });
  }

  projectMembersQuery(projectId: number) {
    return injectQuery(() => ({
      queryKey: ['project-members', projectId],
      queryFn: () => this.projectRepo.getProjectmembers(projectId),
      staleTime: this.staleTime,
    }));
  }
}
