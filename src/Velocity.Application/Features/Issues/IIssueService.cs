namespace Velocity.Application.Features.Issues;

public interface IIssueService
{
  Task<IssueResponse> GetIssueByIdAndProjectIdAsync(int id, int projectId);
  Task<IEnumerable<MinimalIssueResponse>> GetIssuesByProjectIdAsync(int projectId);
  Task<IEnumerable<MinimalIssueResponse>> GetIssuesByTeamIdAsync(int teamId);
  Task<MinimalIssueResponse> CreateIssueAsync(CreateIssueRequest request);
  Task<MinimalIssueResponse> UpdateIssueAsync(int id, UpdateIssueRequest request);
  Task DeleteIssueAsync(int id, int projectId);
}

public sealed class IssueService(
  IIssueRepository issueRepository,
  IIssueQueryService issueQueryService,
  IProjectRepository projectRepository,
  ICurrentUserService currentUserService,
  IIssueRealtimeNotifier issueRealtimeNotifier
) : IIssueService
{
  public async Task<IssueResponse> GetIssueByIdAndProjectIdAsync(int id, int projectId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var issue = await issueQueryService.GetByIdAndProjectIdAsync(id, projectId);
    return issue ?? throw new AppNotFoundException("Issue not found.");
  }

  public async Task<IEnumerable<MinimalIssueResponse>> GetIssuesByProjectIdAsync(int projectId)
  {
    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var project = await projectRepository.GetByIdAsync(projectId);
    if (project is null)
      throw new AppValidationException("Invalid project id");

    return await issueQueryService.GetByProjectIdAsync(projectId);
  }

  public async Task<IEnumerable<MinimalIssueResponse>> GetIssuesByTeamIdAsync(int teamId)
  {
    if (teamId <= 0)
      throw new AppValidationException("Invalid team id");

    return await issueQueryService.GetByTeamIdAsync(teamId);
  }

  public async Task<MinimalIssueResponse> CreateIssueAsync(CreateIssueRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.ProjectId <= 0)
      throw new AppValidationException("Project is required");

    var project = await projectRepository.GetByIdAsync(request.ProjectId);
    if (project is null)
      throw new AppValidationException("Project does not exist");

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    if (request.Description == "")
      throw new AppValidationException("Description is required");

    if (request.StartDate > request.EndDate)
      throw new AppValidationException("Invalid start date");

    try
    {
      var issue = await issueRepository.CreateAsync(request, user.Id);
      var response = await issueQueryService.GetMinimalByIdAsync(issue.Id);
      if (response is null)
        throw new AppNotFoundException("Issue not found.");

      await issueRealtimeNotifier.NotifyIssueCreated(response);
      return response;
    }
    catch (ArgumentException exception)
    {
      throw new AppValidationException(exception.Message);
    }
  }

  public async Task<MinimalIssueResponse> UpdateIssueAsync(int id, UpdateIssueRequest request)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    try
    {
      var existingIssue = await issueRepository.GetByIdAsync(id);
      if (existingIssue is null)
        throw new AppNotFoundException("Issue not found.");

      var previousProjectId = existingIssue.ProjectId;
      var updated = await issueRepository.UpdateAsync(id, request);
      if (updated is null)
        throw new AppNotFoundException("Issue not found.");

      var response = await issueQueryService.GetMinimalByIdAsync(updated.Id);
      if (response is null)
        throw new AppNotFoundException("Issue not found.");

      await issueRealtimeNotifier.NotifyIssueUpdated(new IssueUpdateResult
      {
        Issue = response,
        PreviousProjectId = previousProjectId
      });

      return response;
    }
    catch (ArgumentException exception)
    {
      throw new AppValidationException(exception.Message);
    }
  }

  public async Task DeleteIssueAsync(int id, int projectId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var issue = await issueRepository.GetByIdAndProjectIdAsync(id, projectId);
    if (issue is null)
      throw new AppNotFoundException("Issue not found.");

    var deleted = await issueRepository.DeleteAsync(id, projectId);
    if (!deleted)
      throw new AppNotFoundException("Issue not found.");

    await issueRealtimeNotifier.NotifyIssueRemoved(new IssueRemovedResponse
    {
      IssueId = id,
      ProjectId = projectId
    });
  }
}
