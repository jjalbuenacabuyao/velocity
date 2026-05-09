using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Issues;

public class IssueQueryService(DataContext context) : IIssueQueryService
{
  public async Task<IssueResponse?> GetByIdAndProjectIdAsync(int id, int projectId)
  {
    return await context.Issues
      .Where(i => i.Id == id && i.ProjectId == projectId)
      .ProjectToType<IssueResponse>()
      .FirstOrDefaultAsync();
  }

  public async Task<IEnumerable<MinimalIssueResponse>> GetByProjectIdAsync(int projectId)
  {
    return await context.Issues
      .Where(i => i.ProjectId == projectId)
      .ProjectToType<MinimalIssueResponse>()
      .ToListAsync();
  }

  public async Task<IEnumerable<MinimalIssueResponse>> GetByTeamIdAsync(int teamId)
  {
    return await context.Issues
      .Where(i => i.TeamId == teamId)
      .ProjectToType<MinimalIssueResponse>()
      .ToListAsync();
  }

  public async Task<MinimalIssueResponse?> GetMinimalByIdAsync(int id)
  {
    return await context.Issues
      .Where(i => i.Id == id)
      .ProjectToType<MinimalIssueResponse>()
      .FirstOrDefaultAsync();
  }
}
