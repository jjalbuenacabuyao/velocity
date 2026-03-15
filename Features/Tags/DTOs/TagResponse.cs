namespace Velocity.Server.Features.Tags
{
  public class TagResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public required string Color { get; set; }
    public int ProjectId { get; set; }
  }
}
