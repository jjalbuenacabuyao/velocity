import { inject, Injectable } from '@angular/core';
import { TagRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class TagQueries {
  private readonly tagRepo = inject(TagRepo);
  private readonly staleTime = 5 * 60 * 1000;

  readonly keys = {
    byId: (projectId: number, tagId: number) => ['tags', projectId, tagId] as const,
    byProjectId: (projectId: number) => ['tags', projectId] as const,
  };

  byId(projectId: number, tagId: number) {
    return queryOptions({
      queryKey: this.keys.byId(projectId, tagId),
      queryFn: () => this.tagRepo.getTagById(tagId, projectId),
      staleTime: this.staleTime,
    });
  }

  byProjectId(projectId: number) {
    return queryOptions({
      queryKey: this.keys.byProjectId(projectId),
      queryFn: () => this.tagRepo.getTagsByProjectId(projectId),
      staleTime: this.staleTime,
    });
  }
}
