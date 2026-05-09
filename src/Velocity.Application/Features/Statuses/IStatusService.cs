using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Statuses;

public interface IStatusService
{
  Task<IEnumerable<StatusResponse>> GetStatusesByWorkspaceIdAsync(int workspaceId);
  Task<StatusResponse> GetStatusByIdAsync(int id, int workspaceId);
  Task<StatusResponse> CreateStatusAsync(CreateStatusRequest request);
  Task<StatusResponse> UpdateStatusAsync(int id, int workspaceId, UpdateStatusRequest request);
  Task DeleteStatusAsync(int id, int workspaceId);
}

public sealed class StatusService(
  IStatusRepository statusRepository,
  IStatusQueryService statusQueryService,
  IWorkspaceRepository workspaceRepository,
  ICurrentUserService currentUserService
) : IStatusService
{
  public async Task<IEnumerable<StatusResponse>> GetStatusesByWorkspaceIdAsync(int workspaceId)
  {
    await EnsureWorkspaceMemberAsync(workspaceId);
    return await statusQueryService.GetByWorkspaceIdAsync(workspaceId);
  }

  public async Task<StatusResponse> GetStatusByIdAsync(int id, int workspaceId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    await EnsureWorkspaceMemberAsync(workspaceId);

    var status = await statusQueryService.GetByIdAsync(id);
    if (status is null || status.WorkspaceId != workspaceId)
      throw new AppNotFoundException("Status not found.");

    return status;
  }

  public async Task<StatusResponse> CreateStatusAsync(CreateStatusRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    if (!request.Type.HasValue || !Enum.IsDefined(request.Type.Value))
      throw new AppValidationException("Invalid status type");

    await EnsureWorkspaceMemberAsync(request.WorkspaceId, user.Id);

    var status = await statusRepository.CreateAsync(request, user.Id);
    var response = await statusQueryService.GetByIdAsync(status.Id);
    return response ?? throw new AppNotFoundException("Status not found.");
  }

  public async Task<StatusResponse> UpdateStatusAsync(int id, int workspaceId, UpdateStatusRequest request)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    await EnsureWorkspaceMemberAsync(workspaceId);

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    if (request.Type.HasValue && !Enum.IsDefined(request.Type.Value))
      throw new AppValidationException("Invalid status type");

    var status = await statusRepository.GetByIdAsync(id);
    if (status is null || status.WorkspaceId != workspaceId)
      throw new AppNotFoundException("Status not found.");

    var updated = await statusRepository.UpdateAsync(id, request);
    if (updated is null)
      throw new AppNotFoundException("Status not found.");

    var response = await statusQueryService.GetByIdAsync(updated.Id);
    return response ?? throw new AppNotFoundException("Status not found.");
  }

  public async Task DeleteStatusAsync(int id, int workspaceId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    await EnsureWorkspaceMemberAsync(workspaceId);

    var status = await statusRepository.GetByIdAsync(id);
    if (status is null || status.WorkspaceId != workspaceId)
      throw new AppNotFoundException("Status not found.");

    var deleted = await statusRepository.DeleteAsync(id);
    if (!deleted)
      throw new AppNotFoundException("Status not found.");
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
