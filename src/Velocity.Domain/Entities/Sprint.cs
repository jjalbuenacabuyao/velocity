namespace Velocity.Domain.Entities
{
  public class Sprint
  {
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeletedAt { get; set; }
    public int CreatedBy { get; set; }
    public required string Title { get; set; }
    public string Description { get; set; } = string.Empty;
    public required DateTime StartDate { get; set; }
    public required DateTime EndDate { get; set; }
    public required string Status { get; set; } // Active, Upcoming, or Completed
    public required int WorkspaceId { get; set; }
    public Workspace? Workspace { get; set; }
    public ICollection<Issue> Issues { get; set; } = [];
  }
}
