namespace Velocity.Server.Features.Projects
{
  public class CreateProjectDto
  {
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public required string ProjectCode { get; set; }
    public required bool IsPublic { get; set; }
  }
}