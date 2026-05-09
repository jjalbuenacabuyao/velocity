namespace Velocity.Application.Features.Workspaces
{
  public class MinimalWorkspaceResponse
  {
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public int? DefaultStatusId { get; set; }
    public int? DefaultPriorityLevelId { get; set; }
  }
}
