namespace Velocity.Server.Models
{
  public class Workspace
  {
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public ICollection<Team> Teams { get; set; } = [];
    public ICollection<User> Members { get; set; } = [];
    public ICollection<Project> Projects { get; set; } = [];
  }
}