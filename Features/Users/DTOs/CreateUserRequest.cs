namespace Velocity.Server.Features.Users.DTOs
{
  public class CreateUserRequest
  {
    public required string Email { get; set; }
    public required string FirstName { get; set; }
    public required string LastName { get; set; }
    public string? Thumbnail { get; set; }
  }
}
