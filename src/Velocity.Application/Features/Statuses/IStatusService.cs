using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Statuses;

public interface IStatusService
{
  Task<IEnumerable<StatusResponse>> GetStatusesByProjectIdAsync(int projectId);
  Task<StatusResponse> GetStatusByIdAsync(int id);
  Task<StatusResponse> CreateStatusAsync(CreateStatusRequest request);
  Task<StatusResponse> UpdateStatusAsync(int id, int projectId, UpdateStatusRequest request);
  Task DeleteStatusAsync(int id, int projectId);
}

public sealed class StatusService(
  IStatusRepository statusRepository,
  IStatusQueryService statusQueryService,
  IProjectRepository projectRepository,
  ICurrentUserService currentUserService
) : IStatusService
{
  public async Task<IEnumerable<StatusResponse>> GetStatusesByProjectIdAsync(int projectId)
  {
    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var project = await projectRepository.GetByIdAsync(projectId);
    if (project is null)
      throw new AppValidationException("Invalid project id");

    return await statusQueryService.GetByProjectIdAsync(projectId);
  }

  public async Task<StatusResponse> GetStatusByIdAsync(int id)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    var status = await statusQueryService.GetByIdAsync(id);
    return status ?? throw new AppNotFoundException("Status not found.");
  }

  public async Task<StatusResponse> CreateStatusAsync(CreateStatusRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    if (!request.Type.HasValue || !Enum.IsDefined(request.Type.Value))
      throw new AppValidationException("Invalid status type");

    if (request.ProjectId <= 0)
      throw new AppValidationException("Invalid project id");

    var project = await projectRepository.GetByIdAsync(request.ProjectId);
    if (project is null)
      throw new AppValidationException("Invalid project id");

    var status = await statusRepository.CreateAsync(request, user.Id);
    var response = await statusQueryService.GetByIdAsync(status.Id);
    return response ?? throw new AppNotFoundException("Status not found.");
  }

  public async Task<StatusResponse> UpdateStatusAsync(int id, int projectId, UpdateStatusRequest request)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    if (request.Type.HasValue && !Enum.IsDefined(request.Type.Value))
      throw new AppValidationException("Invalid status type");

    var status = await statusRepository.GetByIdAsync(id);
    if (status is null || status.ProjectId != projectId)
      throw new AppNotFoundException("Status not found.");

    var updated = await statusRepository.UpdateAsync(id, request);
    if (updated is null)
      throw new AppNotFoundException("Status not found.");

    var response = await statusQueryService.GetByIdAsync(updated.Id);
    return response ?? throw new AppNotFoundException("Status not found.");
  }

  public async Task DeleteStatusAsync(int id, int projectId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var status = await statusRepository.GetByIdAsync(id);
    if (status is null || status.ProjectId != projectId)
      throw new AppNotFoundException("Status not found.");

    var deleted = await statusRepository.DeleteAsync(id);
    if (!deleted)
      throw new AppNotFoundException("Status not found.");
  }
}
