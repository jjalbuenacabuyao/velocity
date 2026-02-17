namespace Velocity.Server.Features.WorkLogs
{
  public class WorkLogResponseDto
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string Description { get; set; } = string.Empty;
    public int UserId { get; set; }
  }
}