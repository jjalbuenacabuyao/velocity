using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Issues
{
  public class IssueResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public string Description { get; set; } = string.Empty;
    public int ProjectId { get; set; }
    public required Status Status { get; set; }
    public required PriorityLevel PriorityLevel { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public int? ParentIssueId { get; set; }
    public int? SprintId { get; set; }
    public ICollection<UserResponse> Assignees { get; set; } = [];
  }
}