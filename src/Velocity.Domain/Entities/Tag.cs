namespace Velocity.Domain.Entities
{
  public class Tag
  {
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeletedAt { get; set; }
    public int CreatedBy { get; set; }
    public required string Title { get; set; }
    public required string Color { get; set; }

    public int WorkspaceId { get; set; }
    public required Workspace Workspace { get; set; }

    public ICollection<Issue> Issues { get; set; } = [];
  }
}