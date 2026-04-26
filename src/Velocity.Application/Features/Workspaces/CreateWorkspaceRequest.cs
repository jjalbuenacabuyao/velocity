using Velocity.Domain.Entities;

namespace Velocity.Application.Features.Workspaces
{
  public class CreateWorkspaceRequest
  {
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public List<int> MemberIds { get; set; } = [];
  }
}