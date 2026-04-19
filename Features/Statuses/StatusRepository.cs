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

    public async Task<StatusResponse> CreateStatus(CreateStatusRequest request, int creatorId)
    {
      var status = request.Adapt<Status>();
      status.CreatedBy = creatorId;
      status.Type = request.Type!.Value;

      context.Statuses.Add(status);
      await context.SaveChangesAsync();

      return status.Adapt<StatusResponse>();
    }

    public async Task<StatusResponse?> UpdateStatus(int id, UpdateStatusRequest request)
    {
      var status = await context.Statuses.FirstOrDefaultAsync(s => s.Id == id);
      if (status == null) return null;

      if (!string.IsNullOrEmpty(request.Title))
      {
        status.Title = request.Title;
      }

      if (!string.IsNullOrEmpty(request.Order))
      {
        status.Order = request.Order;
      }

      if (request.Type.HasValue)
      {
        status.Type = request.Type.Value;
      }

      await context.SaveChangesAsync();
      return status.Adapt<StatusResponse>();
    }

    public async Task<bool> DeleteStatus(int id)
    {
      var status = await context.Statuses.FindAsync(id);
      if (status == null) return false;

      context.Statuses.Remove(status);
      await context.SaveChangesAsync();
      return true;
    }
  }
}
