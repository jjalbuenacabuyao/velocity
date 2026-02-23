using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public class WorkspaceResponseDto
  {
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public ICollection<Team> Teams { get; set; } = [];
    public ICollection<User> Members { get; set; } = [];
  }
}