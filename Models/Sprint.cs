namespace Velocity.Server.Models
{
  public class Sprint
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public string Description { get; set; } = string.Empty;
    public required DateTime StartDate { get; set; }
    public required DateTime EndDate { get; set; }
    public required string Status { get; set; } // Active, Upcoming, or Completed
    public required Project Project { get; set; }
    public ICollection<Issue> Issues { get; set; } = [];
  }
}