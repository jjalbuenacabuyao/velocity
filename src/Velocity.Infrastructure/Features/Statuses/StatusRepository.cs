using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Statuses;

public class StatusRepository(DataContext context) : IStatusRepository
{
  public Task<Status?> GetByIdAsync(int id)
  {
    return context.Statuses.FirstOrDefaultAsync(s => s.Id == id);
  }

  public async Task<Status> CreateAsync(CreateStatusRequest request, int creatorId)
  {
    var status = request.Adapt<Status>();
    status.CreatedBy = creatorId;
    status.Type = request.Type!.Value;

    context.Statuses.Add(status);
    await context.SaveChangesAsync();

    return status;
  }

  public async Task<Status?> UpdateAsync(int id, UpdateStatusRequest request)
  {
    var status = await context.Statuses.FirstOrDefaultAsync(s => s.Id == id);
    if (status == null) return null;

    if (!string.IsNullOrEmpty(request.Title))
      status.Title = request.Title;

    if (!string.IsNullOrEmpty(request.Order))
      status.Order = request.Order;

    if (request.Type.HasValue)
      status.Type = request.Type.Value;

    await context.SaveChangesAsync();
    return status;
  }

  public async Task<bool> DeleteAsync(int id)
  {
    var status = await context.Statuses.FindAsync(id);
    if (status == null) return false;

    context.Statuses.Remove(status);
    await context.SaveChangesAsync();
    return true;
  }
}
