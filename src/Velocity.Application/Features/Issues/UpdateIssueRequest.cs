namespace Velocity.Application.Features.Issues
{
  public class UpdateIssueRequest
  {
    public string? Title { get; set; }
    public string? Description { get; set; }
    public int? ProjectId { get; set; }
    public int? TeamId { get; set; }
    public int? StatusId { get; set; }
    public int? PriorityLevelId { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public int? ParentIssueId { get; set; }
    public int? SprintId { get; set; }
    public string? Order { get; set; }
    public IEnumerable<int>? AssigneeIds { get; set; }
    public IEnumerable<int>? TagIds { get; set; }
  }
}