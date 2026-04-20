namespace Velocity.Server.Features.Statuses
{
  public class CreateStatusRequest
  {
    public required string Title { get; set; }
    public required string Order { get; set; }
    public StatusType? Type { get; set; }
    public int ProjectId { get; set; }
    public required string Icon { get; set; }
  }
}
