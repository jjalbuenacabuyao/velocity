using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Teams;

public interface ITeamService
{
    Task<TeamResponse> GetTeamByIdAsync(int id);
    Task<IEnumerable<TeamResponse>> GetTeamsByWorkspaceIdAsync(int workspaceId);
    Task<TeamResponse> CreateTeamAsync(CreateTeamRequest request);
    Task<TeamResponse> UpdateTeamAsync(int id, UpdateTeamRequest request);
    Task DeleteTeamAsync(int id);
}

public sealed class TeamService(
    ITeamRepository teamRepository,
    ITeamQueryService teamQueryService,
    ICurrentUserService currentUserService
) : ITeamService
{
    public async Task<TeamResponse> GetTeamByIdAsync(int id)
    {
        var team = await teamQueryService.GetByIdAsync(id);
        return team ?? throw new AppNotFoundException("Team not found.");
    }

    public async Task<IEnumerable<TeamResponse>> GetTeamsByWorkspaceIdAsync(int workspaceId)
    {
        return await teamQueryService.GetByWorkspaceIdAsync(workspaceId);
    }

    public async Task<TeamResponse> CreateTeamAsync(CreateTeamRequest request)
    {
        var user = await currentUserService.GetRequiredCurrentUserAsync();

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new AppValidationException("Team name cannot be empty");
        }

        try
        {
            var team = await teamRepository.CreateAsync(request, user.Id);
            var response = await teamQueryService.GetByIdAsync(team.Id);
            return response ?? throw new AppNotFoundException("Team not found after creation.");
        }
        catch (ArgumentException exception)
        {
            throw new AppValidationException(exception.Message);
        }
    }

    public async Task<TeamResponse> UpdateTeamAsync(int id, UpdateTeamRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new AppValidationException("Team name cannot be empty");
        }

        await teamRepository.UpdateAsync(id, request);
        var response = await teamQueryService.GetByIdAsync(id);
        return response ?? throw new AppNotFoundException("Team not found.");
    }

    public async Task DeleteTeamAsync(int id)
    {
        await teamRepository.DeleteAsync(id);
    }
}
