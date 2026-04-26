using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Issues;

public class IssueRepository(DataContext context) : IIssueRepository
{
  public async Task<Issue?> GetByIdAsync(int id)
  {
    return await context.Issues
      .Include(i => i.Assignees)
      .Include(i => i.Tags)
      .FirstOrDefaultAsync(i => i.Id == id);
  }

  public Task<Issue?> GetByIdAndProjectIdAsync(int id, int projectId)
  {
    return context.Issues
      .FirstOrDefaultAsync(i => i.Id == id && i.ProjectId == projectId);
  }

  public async Task<Issue> CreateAsync(CreateIssueRequest request, int creatorId)
  {
    var issue = request.Adapt<Issue>();
    issue.CreatedBy = creatorId;

    if (request.AssigneeIds.Any())
      issue.Assignees = await GetWorkspaceAssignees(request.ProjectId, request.AssigneeIds);

    if (request.TagIds.Any())
    {
      var tagIds = request.TagIds.Distinct().ToList();
      var tags = await context.Tags
        .Where(t => tagIds.Contains(t.Id))
        .ToListAsync();

      issue.Tags = tags;
    }

    context.Issues.Add(issue);
    await context.SaveChangesAsync();

    return issue;
  }

  public async Task<Issue?> UpdateAsync(int id, UpdateIssueRequest request)
  {
    var issue = await context.Issues
      .Include(i => i.Assignees)
      .Include(i => i.Tags)
      .FirstOrDefaultAsync(i => i.Id == id);
    if (issue == null) return null;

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

    var targetProjectId = request.ProjectId ?? issue.ProjectId;
    var shouldValidateAssignees = request.ProjectId.HasValue || request.AssigneeIds is not null;

    if (request.AssigneeIds is not null)
    {
      var assignees = await GetWorkspaceAssignees(targetProjectId, request.AssigneeIds);
      issue.Assignees.Clear();
      foreach (var assignee in assignees)
        issue.Assignees.Add(assignee);
    }
    else if (shouldValidateAssignees && issue.Assignees.Count != 0)
    {
      await GetWorkspaceAssignees(targetProjectId, issue.Assignees.Select(assignee => assignee.Id));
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

  private async Task<List<User>> GetWorkspaceAssignees(int projectId, IEnumerable<int> assigneeIds)
  {
    var distinctAssigneeIds = assigneeIds.Distinct().ToList();
    if (distinctAssigneeIds.Count == 0)
      return [];

    var workspaceId = await context.Projects
      .Where(project => project.Id == projectId)
      .Select(project => (int?)project.WorkspaceId)
      .FirstOrDefaultAsync();

    if (!workspaceId.HasValue)
      throw new ArgumentException("Project does not exist");

    var assignees = await context.Users
      .Where(user =>
        distinctAssigneeIds.Contains(user.Id) &&
        user.Workspaces.Any(workspace => workspace.Id == workspaceId.Value))
      .ToListAsync();

    if (assignees.Count != distinctAssigneeIds.Count)
      throw new ArgumentException("Assignees must be members of the project's workspace");

    return assignees;
  }
}
