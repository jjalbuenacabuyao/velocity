using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;
using Velocity.Application.Features.Users;
using Velocity.Application.Features.WorkLogs;

namespace Velocity.Application.Features.Workspaces;

public interface IWorkspaceService
{
  Task<IEnumerable<MinimalWorkspaceResponse>> GetMyWorkspacesAsync();
  Task<WorkspaceResponse> GetWorkspaceByIdAsync(int id);
  Task<IEnumerable<UserResponse>> GetWorkspaceMembersAsync(int id);
  Task<IEnumerable<WorkLogResponse>> GetWorkspaceWorkLogsAsync(int id, DateTime startDate, DateTime endDate);
  Task<MinimalWorkspaceResponse> CreateWorkspaceAsync(CreateWorkspaceRequest request);
  Task<MinimalWorkspaceResponse> UpdateWorkspaceDefaultsAsync(int id, UpdateWorkspaceDefaultsRequest request);
  Task<UserResponse> AddWorkspaceMemberAsync(int id, AddWorkspaceMemberRequest request);
}

public sealed class WorkspaceService(
  IWorkspaceRepository workspaceRepository,
  IWorkspaceQueryService workspaceQueryService,
  IWorkLogQueryService workLogQueryService,
  IUserQueryService userQueryService,
  IStatusRepository statusRepository,
  IPriorityLevelRepository priorityLevelRepository,
  ICurrentUserService currentUserService
) : IWorkspaceService
{
  public async Task<IEnumerable<MinimalWorkspaceResponse>> GetMyWorkspacesAsync()
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();
    return await workspaceQueryService.GetByUserIdAsync(user.Id);
  }

  public async Task<WorkspaceResponse> GetWorkspaceByIdAsync(int id)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();
    var workspace = await workspaceQueryService.GetByIdAsync(id, user.Id);
    return workspace ?? throw new AppNotFoundException("Workspace not found.");
  }

  public async Task<IEnumerable<UserResponse>> GetWorkspaceMembersAsync(int id)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();
    var members = await workspaceQueryService.GetMembersAsync(id, user.Id);
    return members ?? throw new AppNotFoundException("Workspace not found.");
  }

  public async Task<IEnumerable<WorkLogResponse>> GetWorkspaceWorkLogsAsync(
    int id,
    DateTime startDate,
    DateTime endDate
  )
  {
    if (startDate > endDate)
      throw new AppValidationException("startDate cannot be greater than endDate.");

    var user = await currentUserService.GetRequiredCurrentUserAsync();
    var workLogs = await workLogQueryService.GetWorkspaceWorkLogsAsync(id, user.Id, startDate, endDate);
    return workLogs ?? throw new AppNotFoundException("Workspace not found.");
  }

  public async Task<MinimalWorkspaceResponse> CreateWorkspaceAsync(CreateWorkspaceRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.Name == "")
      throw new AppValidationException("Name is required");

    if (!request.MemberIds.Contains(user.Id))
      request.MemberIds.Add(user.Id);

    try
    {
      var workspace = await workspaceRepository.CreateAsync(request, user.Id);
      var response = await workspaceQueryService.GetByIdAsync(workspace.Id, user.Id);
      return response is null
        ? throw new AppNotFoundException("Workspace not found.")
        : new MinimalWorkspaceResponse
        {
          Id = response.Id,
          Name = response.Name,
          Description = response.Description
        };
    }
    catch (ArgumentException exception)
    {
      throw new AppValidationException(exception.Message);
    }
  }

  public async Task<MinimalWorkspaceResponse> UpdateWorkspaceDefaultsAsync(
    int id,
    UpdateWorkspaceDefaultsRequest request
  )
  {
    if (id <= 0)
      throw new AppValidationException("Invalid workspace id");

    var user = await currentUserService.GetRequiredCurrentUserAsync();
    var workspace = await workspaceRepository.GetByIdAsync(id, user.Id);
    if (workspace is null)
      throw new AppNotFoundException("Workspace not found.");

    if (request.DefaultStatusId.HasValue)
    {
      var status = await statusRepository.GetByIdAsync(request.DefaultStatusId.Value);
      if (status is null || status.WorkspaceId != id)
        throw new AppValidationException("Invalid default status id");
    }

    if (request.DefaultPriorityLevelId.HasValue)
    {
      var priorityLevel = await priorityLevelRepository.GetByIdAsync(request.DefaultPriorityLevelId.Value);
      if (priorityLevel is null || priorityLevel.WorkspaceId != id)
        throw new AppValidationException("Invalid default priority level id");
    }

    var updatedWorkspace = await workspaceRepository.UpdateDefaultsAsync(id, request);
    if (updatedWorkspace is null)
      throw new AppNotFoundException("Workspace not found.");

    var response = await workspaceQueryService.GetByIdAsync(updatedWorkspace.Id, user.Id);
    return response is null
      ? throw new AppNotFoundException("Workspace not found.")
      : new MinimalWorkspaceResponse
      {
        Id = response.Id,
        Name = response.Name,
        Description = response.Description,
        DefaultStatusId = response.DefaultStatusId,
        DefaultPriorityLevelId = response.DefaultPriorityLevelId
      };
  }

  public async Task<UserResponse> AddWorkspaceMemberAsync(int id, AddWorkspaceMemberRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.MemberId <= 0)
      throw new AppValidationException("MemberId is required");

    var response = await workspaceRepository.AddMemberAsync(id, user.Id, request.MemberId);
    if (response is null)
      throw new AppNotFoundException("Workspace or member not found.");

    var userResponse = await userQueryService.GetByIdAsync(response.Id);
    return userResponse ?? throw new AppNotFoundException("Workspace or member not found.");
  }
}
