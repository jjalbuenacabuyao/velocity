namespace Velocity.Domain.Entities
{
  public class Issue
  {
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeletedAt { get; set; }
    public int CreatedBy { get; set; }
    public required string Title { get; set; }
    public string Description { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public required string Order { get; set; }

    public int ProjectId { get; set; }
    public required Project Project { get; set; }

    public int TeamId { get; set; }
    public required Team Team { get; set; }

    public int? ParentIssueId { get; set; }
    public Issue? ParentIssue { get; set; }

    public int? SprintId { get; set; }
    public Sprint? Sprint { get; set; }

    public int StatusId { get; set; }
    public required Status Status { get; set; }

    public int PriorityLevelId { get; set; }
    public required PriorityLevel PriorityLevel { get; set; }
    
    public ICollection<User> Assignees { get; set; } = [];
    public ICollection<Tag> Tags { get; set; } = [];
  }
}