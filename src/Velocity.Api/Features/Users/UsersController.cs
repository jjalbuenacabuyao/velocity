using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Users
{
  [ApiController]
  [Route("api/[controller]")]
  public class UsersController(IUserService userService) : ControllerBase
  {
    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IEnumerable<UserResponse>>> GetAll()
    {
      return Ok(await userService.GetAllAsync());
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UserResponse>> GetMe()
    {
      return Ok(await userService.GetMeAsync());
    }

    [HttpPost]
    public async Task<ActionResult<UserResponse>> Create(CreateUserRequest request)
    {
      var created = await userService.CreateAsync(request);
      return CreatedAtAction(nameof(GetMe), new { id = created.Id }, created);
    }

    [HttpPut("me")]
    [Authorize]
    public async Task<ActionResult<UserResponse>> SaveMe(UpdateUserRequest request)
    {
      return Ok(await userService.SaveMeAsync(request));
    }
  }
}
