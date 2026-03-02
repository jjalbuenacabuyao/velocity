namespace Velocity.Server.Features.Statuses
{
  public class CreateStatusRequest
  {
    public required string Title { get; set; }
    public int ProjectId { get; set; }
  }
}