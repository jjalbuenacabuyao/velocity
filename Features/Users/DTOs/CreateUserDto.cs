namespace Velocity.Server.Features.Users.DTOs
{
  public class CreateUserDto
  {
    public required string Email { get; set; }
    public required string FirstName { get; set; }
    public required string LastName { get; set; }
  }
}