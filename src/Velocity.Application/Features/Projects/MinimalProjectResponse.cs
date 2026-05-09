namespace Velocity.Application.Features.Projects
{
  public class MinimalProjectResponse
  {
    public required int Id { get; set; }
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public bool IsPublic { get; set; } = false;
    public int? ProjectLeadId { get; set; }
  }
}
