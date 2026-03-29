namespace Velocity.Server.Models
{
  public class Status
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public required string Order { get; set; }

    public int ProjectId { get; set; }
    public required Project Project { get; set; }

    public ICollection<Issue> Issues { get; set; } = [];
  }
}