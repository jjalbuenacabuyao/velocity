namespace Velocity.Server.Models
{
  public class Tag
  {
    public int Id { get; set; }
    public required string Title { get; set; }
    public required string Color { get; set; }

    public int ProjectId { get; set; }
    public required Project Project { get; set; }

    public ICollection<Issue> Issues { get; set; } = [];
  }
}