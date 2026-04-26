namespace Velocity.Application.Features.Projects
{
  public class CreateProjectRequest
  {
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public required string ProjectCode { get; set; }
    public required bool IsPublic { get; set; }
    public int WorkspaceId { get; set; }
  }
}