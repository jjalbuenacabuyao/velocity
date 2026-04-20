using Velocity.Server.Features.Statuses;

namespace Velocity.Server.Models
{
  public class Status
  {
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeletedAt { get; set; }
    public int CreatedBy { get; set; }
    public required string Title { get; set; }
    public required string Order { get; set; }
    public required string Icon { get; set; }
    public StatusType Type { get; set; }

    public int ProjectId { get; set; }
    public required Project Project { get; set; }

    public ICollection<Issue> Issues { get; set; } = [];
  }
}