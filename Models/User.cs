namespace Velocity.Server.Models
{
  public class User
  {
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeletedAt { get; set; }
    public required string Email { get; set; }
    public required string FirstName { get; set; }
    public required string LastName { get; set; }
    public string? Thumbnail { get; set; }
    public ICollection<Issue> Issues { get; set; } = [];
    public ICollection<Workspace> Workspaces { get; set; } = [];
    public ICollection<WorkLog> WorkLogs { get; set; } = [];
    public ICollection<Project> Projects { get; set; } = [];
  }
}
