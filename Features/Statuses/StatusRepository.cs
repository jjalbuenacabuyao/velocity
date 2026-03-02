using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Statuses
{
  public class StatusRepository(DataContext context) : IStatusRepository
  {
    public async Task<StatusResponse?> GetStatusById(int id)
    {
      return await context.Statuses
        .Where(s => s.Id == id)
        .ProjectToType<StatusResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<StatusResponse>> GetStatusesByProjectId(int projectId)
    {
      return await context.Statuses
        .Where(s => s.ProjectId == projectId)
        .ProjectToType<StatusResponse>()
        .ToListAsync();
    }

    public async Task<StatusResponse> CreateStatus(CreateStatusRequest request)
    {
      var status = request.Adapt<Status>();

      context.Statuses.Add(status);
      await context.SaveChangesAsync();

      return status.Adapt<StatusResponse>();
    }
  }
}