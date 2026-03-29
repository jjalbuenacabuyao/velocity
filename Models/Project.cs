namespace Velocity.Server.Models
{
  public class Project
  {
    public int Id { get; set; }
    public required string Name { get; set; }
    public string Description { get; set; } = string.Empty;
    public required string ProjectCode { get; set; }
    public bool IsPublic { get; set; } = false;
    public int? ProjectLeadId { get; set; }
    public User? ProjectLead { get; set; }
    public int? DefaultStatusId { get; set; }
    public Status? DefaultStatus { get; set; }
    public int? DefaultPriorityLevelId { get; set; }
    public PriorityLevel? DefaultPriorityLevel { get; set; }
    public int WorkspaceId { get; set; }
    public Workspace? Workspace { get; set; }
    public ICollection<User> Members { get; set; } = [];
    public ICollection<Issue> Issues { get; set; } = [];
    public ICollection<Status> Statuses { get; set; } = [];
    public ICollection<PriorityLevel> PriorityLevels { get; set; } = [];
    public ICollection<Tag> Tags { get; set; } = [];
  }
}
