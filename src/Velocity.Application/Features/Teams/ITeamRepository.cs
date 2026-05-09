using Velocity.Domain.Entities;

namespace Velocity.Application.Features.Teams;

public interface ITeamRepository
{
    Task<Team?> GetByIdAsync(int id);
    Task<Team> CreateAsync(CreateTeamRequest request, int userId);
    Task<Team> UpdateAsync(int id, UpdateTeamRequest request);
    Task DeleteAsync(int id);
}
