namespace Velocity.Application.Features.Teams;

public class TeamResponse
{
    public required int Id { get; set; }
    public required string Name { get; set; }
    public required string TeamCode { get; set; }
    public required int WorkspaceId { get; set; }
}
