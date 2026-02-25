using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Users;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  [ApiController]
  [Route("api/[controller]")]
  public class WorkspacesController : ControllerBase
  {
    private readonly IWorkspaceRepository _repo;
    private readonly IUserRepository _userRepo;

    public WorkspacesController(IWorkspaceRepository repository, IUserRepository userRepository)
    {
      _repo = repository;
      _userRepo = userRepository;
    }

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IEnumerable<MinimalWorkspaceResponseDto>>> GetMyWorkspaces()
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var workspaces = await _repo.GetWorkspaceByUserId(user.Id);
      return Ok(workspaces.ToMinimalResponseDto());
    }

    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkspaceResponseDto?>> GetWorkspaceById(
      int id,
      [FromQuery] bool isMinimal
    )
    {
      var workspace = await _repo.GetWorkspaceById(id);
      if (workspace == null) return NotFound();

      if (isMinimal)
      {
        return Ok(workspace.ToMinimalResponseDto());
      }

      return Ok(workspace);
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<MinimalWorkspaceResponseDto>> CreateWorkspace(CreateWorkspaceDto dto)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();
      
      if (dto.Name == "")
        return BadRequest("Name is required");

      var members = new List<User>();
      if (dto.MemberIds?.Any() == true)
      {
        var users = await _userRepo.GetUsersByIds(dto.MemberIds);
        var usersList = users.ToList();
        members.AddRange(usersList);
      }

      if (members.Count != dto.MemberIds?.Count())
        return BadRequest("Some users do not exist");

      members.Add(user);
      
      var workspace = new Workspace
      {
        Name = dto.Name,
        Description = dto.Description,
        Members = members,
      };

      var response = await _repo.CreateWorkspace(workspace);
      return CreatedAtAction(nameof(GetWorkspaceById), new { id = response.Id }, response);
    }
  }
}