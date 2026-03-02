namespace Velocity.Server.Features.Statuses
{
  public class StatusResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public int ProjectId { get; set; }
  }
}