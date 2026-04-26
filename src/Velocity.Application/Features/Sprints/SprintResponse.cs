namespace Velocity.Application.Features.Sprints
{
  public class SprintResponse
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public string Description { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public required string Status { get; set; }
    public int IssuesCount { get; set; }
    public int WorkspaceId { get; set; }
  }
}
