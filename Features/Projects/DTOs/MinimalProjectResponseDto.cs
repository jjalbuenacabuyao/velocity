namespace Velocity.Server.Features.Projects
{
  public class MinimalProjectResponseDto
  {
    public required int Id { get; set; }
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public required string ProjectCode { get; set; }
  }
}