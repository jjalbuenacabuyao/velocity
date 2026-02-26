using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public class CreateWorkspaceRequest
  {
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public IEnumerable<int> MemberIds { get; set; } = [];
  }
}