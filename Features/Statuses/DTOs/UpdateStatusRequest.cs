namespace Velocity.Server.Features.Statuses
{
  public class UpdateStatusRequest
  {
    public string? Title { get; set; }
    public string? Order { get; set; }
    public StatusType? Type { get; set; }
    public string? Icon { get; set; }
  }
}
