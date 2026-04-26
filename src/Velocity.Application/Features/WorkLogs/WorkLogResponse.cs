namespace Velocity.Application.Features.WorkLogs
{
  public class WorkLogResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string Description { get; set; } = string.Empty;
    public bool IsAllDay { get; set; }
    public int UserId { get; set; }
  }
}