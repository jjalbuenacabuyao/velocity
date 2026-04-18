using Velocity.Server.Features.Users.DTOs;

namespace Velocity.Server.Features.Issues
{
  public class MinimalIssueResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public string Description { get; set; } = string.Empty;
    public int ProjectId { get; set; }
    public int StatusId { get; set; }
    public int PriorityLevelId { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public int? ParentIssueId { get; set; }
    public int? SprintId { get; set; }
    public required string Order { get; set; }
    public ICollection<int> TagIds { get; set; } = [];
    public ICollection<UserResponse> Assignees { get; set; } = [];
  }
}
