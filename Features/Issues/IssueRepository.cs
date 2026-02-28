using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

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

    public async Task<MinimalIssueResponse> CreateIssue(CreateIssueRequest request)
    {
      var issue = request.Adapt<Issue>();

      context.Issues.Add(issue);
      await context.SaveChangesAsync();

      return issue.Adapt<MinimalIssueResponse>();
    }
  }
}