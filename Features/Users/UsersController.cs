using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Users
{
  [ApiController]
  [Route("api/[controller]")]
  public class UsersController(IUserRepository repository) : ControllerBase
  {
    private readonly IUserRepository _repo = repository;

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

    [HttpPost]
    public async Task<ActionResult<UserResponse>> Create(CreateUserRequest request)
    {
      if (request.Email == "" || request.FirstName == "" || request.LastName == "")
      {
        return BadRequest("Email, firstname, or lastname cannot be empty");
      }

      var created = await _repo.CreateUser(request);

      return CreatedAtAction(nameof(GetMe), new { id = created.Id }, created);
    }

    [HttpPut("me")]
    [Authorize]
    public async Task<ActionResult<UserResponse>> SaveMe(UpdateUserRequest request)
    {
      var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (email == null) return Unauthorized();

      if (request.FirstName == "")
        return BadRequest("Firstname cannot be empty");

      if (request.LastName == "")
        return BadRequest("Lastname cannot be empty");

      var saved = await _repo.SaveMe(email, request);
      if (saved == null) return Unauthorized();

      return Ok(saved);
    }
  }
}
