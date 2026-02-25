namespace Velocity.Server.Features.Projects
{
  public class MinimalProjectResponseDto
  {
    public required int Id { get; set; }
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public required string ProjectCode { get; set; }
    public bool IsPublic { get; set; } = false;
    public int? ProjectLeadId { get; set; }
  }
}