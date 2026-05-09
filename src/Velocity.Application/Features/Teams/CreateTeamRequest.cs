namespace Velocity.Application.Features.Teams;

public class CreateTeamRequest
{
    public required string Name { get; set; }
    public required string TeamCode { get; set; }
    public required int WorkspaceId { get; set; }
}
