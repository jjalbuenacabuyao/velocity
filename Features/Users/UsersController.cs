using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Users
{
  [ApiController]
  [Route("api/[controller]")]
  public class UsersController : ControllerBase
  {
    private readonly IUserRepository _repo;
    public UsersController(IUserRepository repository)
    {
      _repo = repository;
    }

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IEnumerable<UserResponse>>> GetAll()
    {
      var users = await _repo.GetAll();
      return Ok(users);
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UserResponse>> GetMe()
    {
      var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (email == null) return Unauthorized();

      var user = await _repo.GetMe(email);
      if (user == null) return Unauthorized();

      return Ok(user);
    }

    public async Task<ActionResult<UserResponse>> Create(CreateUserRequest request)
    {
      if (request.Email == "" || request.FirstName == "" || request.LastName == "")
      {
        return BadRequest("Email, firstname, or lastname cannot be empty");
      }

      var created = await _repo.CreateUser(request);

      return CreatedAtAction(nameof(GetMe), new { id = created.Id }, created);
    }
  }
}