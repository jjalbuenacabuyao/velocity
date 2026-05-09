namespace Velocity.Application.Features.Teams;

public interface ITeamQueryService
{
    Task<TeamResponse?> GetByIdAsync(int id);
    Task<IEnumerable<TeamResponse>> GetByWorkspaceIdAsync(int workspaceId);
}
