import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { MilestoneRepo } from '@core/api/milestone-repo';
import { invalidateMilestones } from '@core/queries/milestone-query';
import { SaveMilestoneRequest } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

@Service()
export class MilestoneMutation {
  private readonly milestoneRepo = inject(MilestoneRepo);

  /** Changes the milestone with that ID, or else adds one. */
  save(workspaceId: string, projectId: string, milestoneId?: string) {
    return mutationOptions({
      mutationFn: (req: SaveMilestoneRequest) =>
        milestoneId
          ? this.milestoneRepo.updateMilestone(
              workspaceId,
              projectId,
              milestoneId,
              req,
            )
          : this.milestoneRepo.createMilestone(workspaceId, projectId, req),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: (_data, _req, _result, context) =>
        invalidateMilestones(context.client, workspaceId),
    });
  }

  delete(workspaceId: string, projectId: string) {
    return mutationOptions({
      mutationFn: (milestoneId: string) =>
        this.milestoneRepo.deleteMilestone(workspaceId, projectId, milestoneId),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: (_data, _req, _result, context) => {
        invalidateMilestones(context.client, workspaceId);
        // Its issues no longer have one.
        context.client.invalidateQueries({ queryKey: ['issue'] });
      },
    });
  }
}
