using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Issues;

public class IssueRepository(DataContext context) : IIssueRepository
{
  public async Task<Issue?> GetByIdAsync(int id)
  {
    return await context.Issues.FirstOrDefaultAsync(i => i.Id == id);
  }

  public Task<Issue?> GetByIdAndProjectIdAsync(int id, int projectId)
  {
    return context.Issues
      .Include(i => i.Team) // Include Team here
      .FirstOrDefaultAsync(i => i.Id == id && i.ProjectId == projectId);
  }

  public async Task<Issue> CreateAsync(CreateIssueRequest request, int creatorId)
  {
    var workspaceId = await GetProjectWorkspaceId(request.ProjectId);
    await EnsureStatusBelongsToWorkspaceAsync(request.StatusId, workspaceId);
    await EnsurePriorityLevelBelongsToWorkspaceAsync(request.PriorityLevelId, workspaceId);
    await EnsureTeamBelongsToWorkspaceAsync(request.TeamId, workspaceId); // Ensure Team belongs to workspace

    var issue = request.Adapt<Issue>();
    issue.CreatedBy = creatorId;
    issue.TeamId = request.TeamId; // Set the TeamId from the request

    if (request.AssigneeIds.Any())
      issue.Assignees = await GetWorkspaceAssignees(workspaceId, request.AssigneeIds);

    if (request.TagIds.Any())
      issue.Tags = await GetWorkspaceTagsAsync(workspaceId, request.TagIds);

    context.Issues.Add(issue);
    await context.SaveChangesAsync();

    return issue;
  }

  public async Task<Issue?> UpdateAsync(int id, UpdateIssueRequest request)
  {
    var issue = await context.Issues
      .Include(i => i.Assignees)
      .Include(i => i.Tags)
      .Include(i => i.Team) // Include Team here
      .FirstOrDefaultAsync(i => i.Id == id);
    if (issue == null) return null;

    var targetProjectId = request.ProjectId ?? issue.ProjectId;
    var workspaceId = await GetProjectWorkspaceId(targetProjectId);
    await EnsureStatusBelongsToWorkspaceAsync(request.StatusId ?? issue.StatusId, workspaceId);
    await EnsurePriorityLevelBelongsToWorkspaceAsync(request.PriorityLevelId ?? issue.PriorityLevelId, workspaceId);

    if (request.TeamId.HasValue)
    {
        await EnsureTeamBelongsToWorkspaceAsync(request.TeamId.Value, workspaceId); // Ensure new team belongs to workspace
        issue.TeamId = request.TeamId.Value;
    }

    List<Tag>? replacementTags = null;
    if (request.TagIds is not null)
      replacementTags = await GetWorkspaceTagsAsync(workspaceId, request.TagIds);
    else if (issue.Tags.Count != 0)
      await EnsureTagsBelongToWorkspaceAsync(workspaceId, issue.Tags.Select(tag => tag.Id));

    if (request.Title is not null)
      issue.Title = request.Title;

    if (request.Description is not null)
      issue.Description = request.Description;

    if (request.ProjectId.HasValue)
      issue.ProjectId = request.ProjectId.Value;

    if (request.StatusId.HasValue)
      issue.StatusId = request.StatusId.Value;

    if (request.PriorityLevelId.HasValue)
      issue.PriorityLevelId = request.PriorityLevelId.Value;

    if (request.StartDate.HasValue)
      issue.StartDate = request.StartDate.Value;

    if (request.EndDate.HasValue)
      issue.EndDate = request.EndDate.Value;

    if (request.ParentIssueId.HasValue)
      issue.ParentIssueId = request.ParentIssueId.Value;

    if (request.SprintId.HasValue)
      issue.SprintId = request.SprintId.Value;

    if (request.Order is not null)
      issue.Order = request.Order;

    var shouldValidateAssignees = request.ProjectId.HasValue || request.AssigneeIds is not null;

    if (request.AssigneeIds is not null)
    {
      var assignees = await GetWorkspaceAssignees(workspaceId, request.AssigneeIds);
      issue.Assignees.Clear();
      foreach (var assignee in assignees)
        issue.Assignees.Add(assignee);
    }
    else if (shouldValidateAssignees && issue.Assignees.Count != 0)
    {
      await GetWorkspaceAssignees(workspaceId, issue.Assignees.Select(assignee => assignee.Id));
    }

    if (replacementTags is not null)
    {
      issue.Tags.Clear();
      foreach (var tag in replacementTags)
        issue.Tags.Add(tag);
    }

    await context.SaveChangesAsync();
    return issue;
  }

  public async Task<bool> DeleteAsync(int id, int projectId)
  {
    var issue = await context.Issues
      .FirstOrDefaultAsync(i => i.Id == id && i.ProjectId == projectId);
    if (issue == null) return false;

    context.Issues.Remove(issue);
    await context.SaveChangesAsync();
    return true;
  }

  private async Task<int> GetProjectWorkspaceId(int projectId)
  {
    var workspaceId = await context.Projects
      .Where(project => project.Id == projectId)
      .Select(project => (int?)project.WorkspaceId)
      .FirstOrDefaultAsync();

    if (!workspaceId.HasValue)
      throw new ArgumentException("Project does not exist");

    return workspaceId.Value;
  }

  private async Task EnsureStatusBelongsToWorkspaceAsync(int statusId, int workspaceId)
  {
    var statusExists = await context.Statuses
      .AnyAsync(status => status.Id == statusId && status.WorkspaceId == workspaceId);

    if (!statusExists)
      throw new ArgumentException("Status must belong to the project's workspace");
  }

  private async Task EnsurePriorityLevelBelongsToWorkspaceAsync(int priorityLevelId, int workspaceId)
  {
    var priorityLevelExists = await context.PriorityLevels
      .AnyAsync(priorityLevel => priorityLevel.Id == priorityLevelId && priorityLevel.WorkspaceId == workspaceId);

    if (!priorityLevelExists)
      throw new ArgumentException("Priority level must belong to the project's workspace");
  }
  
  private async Task EnsureTeamBelongsToWorkspaceAsync(int teamId, int workspaceId)
  {
    var teamExists = await context.Teams
      .AnyAsync(team => team.Id == teamId && team.WorkspaceId == workspaceId);

    if (!teamExists)
      throw new ArgumentException("Team must belong to the project's workspace");
  }

  private async Task EnsureTagsBelongToWorkspaceAsync(int workspaceId, IEnumerable<int> tagIds)
  {
    _ = await GetWorkspaceTagsAsync(workspaceId, tagIds);
  }

  private async Task<List<Tag>> GetWorkspaceTagsAsync(int workspaceId, IEnumerable<int> tagIds)
  {
    var distinctTagIds = tagIds.Distinct().ToList();
    if (distinctTagIds.Count == 0)
      return [];

    var tags = await context.Tags
      .Where(tag => distinctTagIds.Contains(tag.Id) && tag.WorkspaceId == workspaceId)
      .ToListAsync();

    if (tags.Count != distinctTagIds.Count)
      throw new ArgumentException("Tags must belong to the project's workspace");

    return tags;
  }

  private async Task<List<User>> GetWorkspaceAssignees(int workspaceId, IEnumerable<int> assigneeIds)
  {
    var distinctAssigneeIds = assigneeIds.Distinct().ToList();
    if (distinctAssigneeIds.Count == 0)
      return [];

    var assignees = await context.Users
      .Where(user =>
        distinctAssigneeIds.Contains(user.Id) &&
        user.Workspaces.Any(workspace => workspace.Id == workspaceId))
      .ToListAsync();

    if (assignees.Count != distinctAssigneeIds.Count)
      throw new ArgumentException("Assignees must be members of the project's workspace");

    return assignees;
  }
}
