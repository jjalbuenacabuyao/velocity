using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Sprints;

public interface ISprintService
{
  Task<IEnumerable<SprintResponse>> GetSprintsAsync(int workspaceId);
  Task<SprintResponse> GetSprintByIdAsync(int id, int workspaceId);
  Task<SprintResponse> CreateSprintAsync(CreateSprintRequest request);
  Task<SprintResponse> UpdateSprintAsync(int id, int workspaceId, UpdateSprintRequest request);
  Task DeleteSprintAsync(int id, int workspaceId);
}

public sealed class SprintService(
  ISprintRepository sprintRepository,
  ISprintQueryService sprintQueryService,
  IWorkspaceRepository workspaceRepository,
  ICurrentUserService currentUserService
) : ISprintService
{
  public async Task<IEnumerable<SprintResponse>> GetSprintsAsync(int workspaceId)
  {
    if (workspaceId <= 0)
      throw new AppValidationException("Invalid workspace id");

    var user = await currentUserService.GetRequiredCurrentUserAsync();
    var workspace = await workspaceRepository.GetByIdAsync(workspaceId, user.Id);
    if (workspace is null)
      throw new AppNotFoundException("Workspace not found.");

    return await sprintQueryService.GetByWorkspaceIdAsync(workspaceId);
  }

  public async Task<SprintResponse> GetSprintByIdAsync(int id, int workspaceId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid sprint id");

    if (workspaceId <= 0)
      throw new AppValidationException("Invalid workspace id");

    var user = await currentUserService.GetRequiredCurrentUserAsync();
    var workspace = await workspaceRepository.GetByIdAsync(workspaceId, user.Id);
    if (workspace is null)
      throw new AppNotFoundException("Workspace not found.");

    var sprint = await sprintQueryService.GetByIdAndWorkspaceIdAsync(id, workspaceId);
    return sprint ?? throw new AppNotFoundException("Sprint not found.");
  }

  public async Task<SprintResponse> CreateSprintAsync(CreateSprintRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    var workspace = await workspaceRepository.GetByIdAsync(request.WorkspaceId, user.Id);
    if (workspace is null)
      throw new AppValidationException("Workspace does not exist");

    var sprint = await sprintRepository.CreateAsync(request, user.Id);
    var response = await sprintQueryService.GetByIdAndWorkspaceIdAsync(sprint.Id, sprint.WorkspaceId);
    return response ?? throw new AppNotFoundException("Sprint not found.");
  }

  public async Task<SprintResponse> UpdateSprintAsync(
    int id,
    int workspaceId,
    UpdateSprintRequest request
  )
  {
    if (id <= 0)
      throw new AppValidationException("Invalid sprint id");

    if (workspaceId <= 0)
      throw new AppValidationException("Invalid workspace id");

    var user = await currentUserService.GetRequiredCurrentUserAsync();
    var workspace = await workspaceRepository.GetByIdAsync(workspaceId, user.Id);
    if (workspace is null)
      throw new AppNotFoundException("Workspace not found.");

    var existingSprint = await sprintRepository.GetByIdAndWorkspaceIdAsync(id, workspaceId);
    if (existingSprint is null)
      throw new AppNotFoundException("Sprint not found.");

    var startDate = request.StartDate ?? existingSprint.StartDate;
    var endDate = request.EndDate ?? existingSprint.EndDate;
    if (startDate > endDate)
      throw new AppValidationException("Invalid start date");

    var updatedSprint = await sprintRepository.UpdateAsync(id, workspaceId, request);
    if (updatedSprint is null)
      throw new AppNotFoundException("Sprint not found.");

    var response = await sprintQueryService.GetByIdAndWorkspaceIdAsync(updatedSprint.Id, updatedSprint.WorkspaceId);
    return response ?? throw new AppNotFoundException("Sprint not found.");
  }

  public async Task DeleteSprintAsync(int id, int workspaceId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid sprint id");

    if (workspaceId <= 0)
      throw new AppValidationException("Invalid workspace id");

    var user = await currentUserService.GetRequiredCurrentUserAsync();
    var workspace = await workspaceRepository.GetByIdAsync(workspaceId, user.Id);
    if (workspace is null)
      throw new AppNotFoundException("Workspace not found.");

    var deleted = await sprintRepository.DeleteAsync(id, workspaceId);
    if (!deleted)
      throw new AppNotFoundException("Sprint not found.");
  }
}
