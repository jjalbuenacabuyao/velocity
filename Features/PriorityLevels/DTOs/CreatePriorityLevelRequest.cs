namespace Velocity.Server.Features.PriorityLevels
{
  public class CreatePriorityLevelRequest
  {
    public required string Title { get; set; }
    public required string Order { get; set; }
    public int ProjectId { get; set; }
    public required string Icon { get; set; }
  }
}