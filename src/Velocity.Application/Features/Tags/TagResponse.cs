namespace Velocity.Application.Features.Tags
{
  public class TagResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public required string Color { get; set; }
    public int WorkspaceId { get; set; }
  }
}
