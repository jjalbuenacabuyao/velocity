namespace Velocity.Domain.Entities
{
  public class Team
  {
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeletedAt { get; set; }
    public int CreatedBy { get; set; }
    public required string Name { get; set; }
    public required string TeamCode { get; set; }

    public int WorkspaceId { get; set; }
    public required Workspace Workspace { get; set; }

    public ICollection<User> Members { get; set; } = [];
    public ICollection<Issue> Issues { get; set; } = [];
  }
}