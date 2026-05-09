using Velocity.Application.Features.Projects;

namespace Velocity.Application.Features.Workspaces
{
  public class WorkspaceResponse
  {
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public int? DefaultStatusId { get; set; }
    public int? DefaultPriorityLevelId { get; set; }
    public ICollection<MinimalProjectResponse> Projects { get; set; } = [];
  }
}
