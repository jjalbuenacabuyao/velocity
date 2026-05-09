using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Application.Features.Teams;

namespace Velocity.Infrastructure.Features.Teams;

public class TeamQueryService(DataContext context) : ITeamQueryService
{
    public async Task<TeamResponse?> GetByIdAsync(int id)
    {
        return await context.Teams
            .Where(t => t.Id == id)
            .ProjectToType<TeamResponse>()
            .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<TeamResponse>> GetByWorkspaceIdAsync(int workspaceId)
    {
        return await context.Teams
            .Where(t => t.WorkspaceId == workspaceId)
            .ProjectToType<TeamResponse>()
            .ToListAsync();
    }
}
