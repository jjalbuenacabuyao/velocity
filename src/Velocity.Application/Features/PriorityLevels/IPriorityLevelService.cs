using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.PriorityLevels;

public interface IPriorityLevelService
{
  Task<IEnumerable<PriorityLevelResponse>> GetPriorityLevelsByProjectIdAsync(int projectId);
  Task<PriorityLevelResponse> GetPriorityLevelByIdAsync(int id);
  Task<PriorityLevelResponse> CreatePriorityLevelAsync(CreatePriorityLevelRequest request);
  Task<PriorityLevelResponse> UpdatePriorityLevelAsync(int id, int projectId, UpdatePriorityLevelRequest request);
  Task DeletePriorityLevelAsync(int id, int projectId);
}

public sealed class PriorityLevelService(
  IPriorityLevelRepository priorityLevelRepository,
  IPriorityLevelQueryService priorityLevelQueryService,
  IProjectRepository projectRepository,
  ICurrentUserService currentUserService
) : IPriorityLevelService
{
  public async Task<IEnumerable<PriorityLevelResponse>> GetPriorityLevelsByProjectIdAsync(int projectId)
  {
    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var project = await projectRepository.GetByIdAsync(projectId);
    if (project is null)
      throw new AppValidationException("Invalid project id");

    return await priorityLevelQueryService.GetByProjectIdAsync(projectId);
  }

  public async Task<PriorityLevelResponse> GetPriorityLevelByIdAsync(int id)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    var priorityLevel = await priorityLevelQueryService.GetByIdAsync(id);
    return priorityLevel ?? throw new AppNotFoundException("Priority level not found.");
  }

  public async Task<PriorityLevelResponse> CreatePriorityLevelAsync(CreatePriorityLevelRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.ProjectId <= 0)
      throw new AppValidationException("Invalid project id");

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    var priorityLevel = await priorityLevelRepository.CreateAsync(request, user.Id);
    var response = await priorityLevelQueryService.GetByIdAsync(priorityLevel.Id);
    return response ?? throw new AppNotFoundException("Priority level not found.");
  }

  public async Task<PriorityLevelResponse> UpdatePriorityLevelAsync(
    int id,
    int projectId,
    UpdatePriorityLevelRequest request
  )
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    var priorityLevel = await priorityLevelRepository.GetByIdAsync(id);
    if (priorityLevel is null || priorityLevel.ProjectId != projectId)
      throw new AppNotFoundException("Priority level not found.");

    var updated = await priorityLevelRepository.UpdateAsync(id, request);
    if (updated is null)
      throw new AppNotFoundException("Priority level not found.");

    var response = await priorityLevelQueryService.GetByIdAsync(updated.Id);
    return response ?? throw new AppNotFoundException("Priority level not found.");
  }

  public async Task DeletePriorityLevelAsync(int id, int projectId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var priorityLevel = await priorityLevelRepository.GetByIdAsync(id);
    if (priorityLevel is null || priorityLevel.ProjectId != projectId)
      throw new AppNotFoundException("Priority level not found.");

    var deleted = await priorityLevelRepository.DeleteAsync(id);
    if (!deleted)
      throw new AppNotFoundException("Priority level not found.");
  }
}
