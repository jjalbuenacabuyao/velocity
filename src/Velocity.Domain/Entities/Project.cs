namespace Velocity.Domain.Entities
{
  public class Project
  {
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeletedAt { get; set; }
    public int CreatedBy { get; set; }
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public bool IsPublic { get; set; } = false;
    public int? ProjectLeadId { get; set; }
    public User? ProjectLead { get; set; }
    public int WorkspaceId { get; set; }
    public Workspace? Workspace { get; set; }
    public ICollection<Issue> Issues { get; set; } = [];
  }
}
