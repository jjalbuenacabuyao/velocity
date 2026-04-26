namespace Velocity.Application.Features.Tags
{
  public class CreateTagRequest
  {
    public required string Title { get; set; }
    public required string Color { get; set; }
    public int ProjectId { get; set; }
  }
}
