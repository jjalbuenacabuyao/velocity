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
      {
        var assigneeIds = request.AssigneeIds.Distinct().ToList();
        var assignees = await context.Users
          .Where(u => assigneeIds.Contains(u.Id))
          .ToListAsync();

        issue.Assignees = assignees;
      }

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

      if (request.AssigneeIds is not null)
      {
        var assigneeIds = request.AssigneeIds.Distinct().ToList();
        var assignees = await context.Users
          .Where(u => assigneeIds.Contains(u.Id))
          .ToListAsync();

        issue.Assignees.Clear();
        foreach (var assignee in assignees)
          issue.Assignees.Add(assignee);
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
