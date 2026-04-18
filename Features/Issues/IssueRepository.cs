using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;
using Velocity.Server.Features.Issues.Realtime;

namespace Velocity.Server.Features.Issues
{
  public class IssueRepository(DataContext context) : IIssueRepository
  {
    public async Task<IssueResponse?> GetIssueByIdAndProjectId(int id, int projectId)
    {
      return await context.Issues
        .Where(i => i.Id == id && i.ProjectId == projectId)
        .ProjectToType<IssueResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<MinimalIssueResponse>> GetIssuesByProjectId(int projectId)
    {
      return await context.Issues
        .Where(i => i.ProjectId == projectId)
        .ProjectToType<MinimalIssueResponse>()
        .ToListAsync();
    }

    public async Task<MinimalIssueResponse> CreateIssue(CreateIssueRequest request, int creatorId)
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

      return await context.Issues
        .Where(i => i.Id == issue.Id)
        .ProjectToType<MinimalIssueResponse>()
        .FirstAsync();
    }

    public async Task<IssueUpdateResult?> UpdateIssue(int id, UpdateIssueRequest request)
    {
      var issue = await context.Issues
        .Include(i => i.Assignees)
        .Include(i => i.Tags)
        .FirstOrDefaultAsync(i => i.Id == id);
      if (issue == null) return null;

      var previousProjectId = issue.ProjectId;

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
      var updatedIssue = await context.Issues
        .Where(i => i.Id == issue.Id)
        .ProjectToType<MinimalIssueResponse>()
        .FirstAsync();

      return new IssueUpdateResult
      {
        Issue = updatedIssue,
        PreviousProjectId = previousProjectId
      };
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

    public async Task<IssueRemovedResponse?> DeleteIssue(int id, int projectId)
    {
      var issue = await context.Issues
        .FirstOrDefaultAsync(i => i.Id == id && i.ProjectId == projectId);
      if (issue == null) return null;

      context.Issues.Remove(issue);
      await context.SaveChangesAsync();

      return new IssueRemovedResponse
      {
        IssueId = id,
        ProjectId = projectId,
      };
    }
  }
}
