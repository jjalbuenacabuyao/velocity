namespace Velocity.Server.Features.PriorityLevels
{
  public class PriorityLevelResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public required string Order { get; set; }
    public int ProjectId { get; set; }
    public required string Icon { get; set; }
  }
}