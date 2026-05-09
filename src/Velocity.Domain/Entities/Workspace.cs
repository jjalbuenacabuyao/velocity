namespace Velocity.Domain.Entities
{
  public class Workspace
  {
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeletedAt { get; set; }
    public int CreatedBy { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public int? DefaultStatusId { get; set; }
    public Status? DefaultStatus { get; set; }
    public int? DefaultPriorityLevelId { get; set; }
    public PriorityLevel? DefaultPriorityLevel { get; set; }
    public ICollection<User> Members { get; set; } = [];
    public ICollection<Project> Projects { get; set; } = [];
    public ICollection<Status> Statuses { get; set; } = [];
    public ICollection<PriorityLevel> PriorityLevels { get; set; } = [];
    public ICollection<Tag> Tags { get; set; } = [];
    public ICollection<Team> Teams { get; set; } = [];
  }
}
