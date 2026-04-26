namespace Velocity.Application.Features.Users
{
  public class UserResponse
  {
    public int Id { get; set; }
    public required string Email { get; set; }
    public required string FirstName { get; set; }
    public required string LastName { get; set; }
    public string? Thumbnail { get; set; }
  }
}
