namespace Velocity.Application.Features.Statuses
{
  public class UpdateStatusRequest
  {
    public string? Title { get; set; }
    public string? Order { get; set; }
    public StatusType? Type { get; set; }
  }
}
