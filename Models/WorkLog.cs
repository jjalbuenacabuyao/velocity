namespace Velocity.Server.Models
{
  public class WorkLog
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string Description { get; set; } = string.Empty;
    public bool IsAllDay { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
  }
}
