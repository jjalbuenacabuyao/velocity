using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Application.Features.Teams;
using Velocity.Domain.Entities;
using Velocity.Infrastructure.Persistence;

namespace Velocity.Infrastructure.Features.Teams;

public class TeamRepository(DataContext context) : ITeamRepository
{
    public Task<Team?> GetByIdAsync(int id)
    {
        return context.Teams.FirstOrDefaultAsync(t => t.Id == id);
    }

    public async Task<Team> CreateAsync(CreateTeamRequest request, int userId)
    {
        var workspaceExists = await context.Workspaces.AnyAsync(w => w.Id == request.WorkspaceId);
        if (!workspaceExists)
            throw new ArgumentException("Workspace does not exist");

        var isWorkspaceMember = await context.Workspaces
            .AnyAsync(w => w.Id == request.WorkspaceId && w.Members.Any(m => m.Id == userId));

        if (!isWorkspaceMember)
            throw new ArgumentException("User must be a member of the workspace to create a team");

        var newTeam = request.Adapt<Team>();
        newTeam.CreatedBy = userId;

        context.Teams.Add(newTeam);
        await context.SaveChangesAsync();
        return newTeam;
    }

    public async Task<Team> UpdateAsync(int id, UpdateTeamRequest request)
    {
        var team = await context.Teams.FirstOrDefaultAsync(t => t.Id == id);
        if (team == null)
            throw new ArgumentException("Team not found");

        request.Adapt(team);
        team.UpdatedAt = DateTime.UtcNow;

        await context.SaveChangesAsync();
        return team;
    }

    public async Task DeleteAsync(int id)
    {
        var team = await context.Teams.FirstOrDefaultAsync(t => t.Id == id);
        if (team != null)
        {
            context.Teams.Remove(team);
            await context.SaveChangesAsync();
        }
    }
}
