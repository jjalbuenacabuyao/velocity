using Velocity.Server.Features.Projects;

namespace Velocity.Server.Features.Workspaces
{
  public class WorkspaceResponseDto
  {
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public ICollection<MinimalProjectResponseDto> Projects { get; set; } = [];
  }
}