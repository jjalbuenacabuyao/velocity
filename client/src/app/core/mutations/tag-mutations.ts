import { inject, Injectable } from '@angular/core';
import { TagQueries } from '@core/queries';
import { TagRepo } from '@core/services';
import { CreateTagRequest } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class TagMutations {
  private readonly tagRepo = inject(TagRepo);
  private readonly tagQueries = inject(TagQueries);
  private readonly queryClient = inject(QueryClient);

  create(projectId: number) {
    return mutationOptions({
      mutationKey: ['tags', 'create', projectId],
      mutationFn: (req: CreateTagRequest) => this.tagRepo.createTag(req),
      onSuccess: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.tagQueries.keys.byProjectId(projectId),
        }),
    });
  }
}
