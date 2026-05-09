namespace Velocity.Application.Features.Statuses
{
  public class StatusResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public required string Order { get; set; }
    public StatusType Type { get; set; }
    public int WorkspaceId { get; set; }
  }
}
