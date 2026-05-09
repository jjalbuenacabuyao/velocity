using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.PriorityLevels;

public interface IPriorityLevelService
{
  Task<IEnumerable<PriorityLevelResponse>> GetPriorityLevelsByWorkspaceIdAsync(int workspaceId);
  Task<PriorityLevelResponse> GetPriorityLevelByIdAsync(int id, int workspaceId);
  Task<PriorityLevelResponse> CreatePriorityLevelAsync(CreatePriorityLevelRequest request);
  Task<PriorityLevelResponse> UpdatePriorityLevelAsync(int id, int workspaceId, UpdatePriorityLevelRequest request);
  Task DeletePriorityLevelAsync(int id, int workspaceId);
}

public sealed class PriorityLevelService(
  IPriorityLevelRepository priorityLevelRepository,
  IPriorityLevelQueryService priorityLevelQueryService,
  IWorkspaceRepository workspaceRepository,
  ICurrentUserService currentUserService
) : IPriorityLevelService
{
  public async Task<IEnumerable<PriorityLevelResponse>> GetPriorityLevelsByWorkspaceIdAsync(int workspaceId)
  {
    await EnsureWorkspaceMemberAsync(workspaceId);
    return await priorityLevelQueryService.GetByWorkspaceIdAsync(workspaceId);
  }

  public async Task<PriorityLevelResponse> GetPriorityLevelByIdAsync(int id, int workspaceId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    await EnsureWorkspaceMemberAsync(workspaceId);

    var priorityLevel = await priorityLevelQueryService.GetByIdAsync(id);
    if (priorityLevel is null || priorityLevel.WorkspaceId != workspaceId)
      throw new AppNotFoundException("Priority level not found.");

    return priorityLevel;
  }

  public async Task<PriorityLevelResponse> CreatePriorityLevelAsync(CreatePriorityLevelRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    await EnsureWorkspaceMemberAsync(request.WorkspaceId, user.Id);

    var priorityLevel = await priorityLevelRepository.CreateAsync(request, user.Id);
    var response = await priorityLevelQueryService.GetByIdAsync(priorityLevel.Id);
    return response ?? throw new AppNotFoundException("Priority level not found.");
  }

  public async Task<PriorityLevelResponse> UpdatePriorityLevelAsync(
    int id,
    int workspaceId,
    UpdatePriorityLevelRequest request
  )
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    await EnsureWorkspaceMemberAsync(workspaceId);

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    var priorityLevel = await priorityLevelRepository.GetByIdAsync(id);
    if (priorityLevel is null || priorityLevel.WorkspaceId != workspaceId)
      throw new AppNotFoundException("Priority level not found.");

    var updated = await priorityLevelRepository.UpdateAsync(id, request);
    if (updated is null)
      throw new AppNotFoundException("Priority level not found.");

    var response = await priorityLevelQueryService.GetByIdAsync(updated.Id);
    return response ?? throw new AppNotFoundException("Priority level not found.");
  }

  public async Task DeletePriorityLevelAsync(int id, int workspaceId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    await EnsureWorkspaceMemberAsync(workspaceId);

    var priorityLevel = await priorityLevelRepository.GetByIdAsync(id);
    if (priorityLevel is null || priorityLevel.WorkspaceId != workspaceId)
      throw new AppNotFoundException("Priority level not found.");

    var deleted = await priorityLevelRepository.DeleteAsync(id);
    if (!deleted)
      throw new AppNotFoundException("Priority level not found.");
  }

  private async Task EnsureWorkspaceMemberAsync(int workspaceId)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();
    await EnsureWorkspaceMemberAsync(workspaceId, user.Id);
  }

  private async Task EnsureWorkspaceMemberAsync(int workspaceId, int userId)
  {
    if (workspaceId <= 0)
      throw new AppValidationException("Invalid workspace id");

    var isMember = await workspaceRepository.IsUserWorkspaceMemberAsync(workspaceId, userId);
    if (!isMember)
      throw new AppValidationException("Invalid workspace id");
  }
}
