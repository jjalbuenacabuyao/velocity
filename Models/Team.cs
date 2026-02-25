namespace Velocity.Server.Models
{
  public class Team
  {
    public int Id { get; set; }
    public required string Name { get; set; }
    public ICollection<User> Users { get; set; } = [];
    
    public int WorkspaceId { get; set; }
    public required Workspace Workspace { get; set; }
  }
}