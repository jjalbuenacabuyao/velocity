namespace Velocity.Application.Features.Statuses
{
  public class CreateStatusRequest
  {
    public required string Title { get; set; }
    public required string Order { get; set; }
    public StatusType? Type { get; set; }
    public int WorkspaceId { get; set; }
  }
}
