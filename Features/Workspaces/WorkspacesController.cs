using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Users;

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
    public async Task<ActionResult<IEnumerable<MinimalWorkspaceResponse>>> GetMyWorkspaces()
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var workspaces = await _repo.GetWorkspacesByUserId(user.Id);
      return Ok(workspaces);
    }

    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkspaceResponse?>> GetWorkspaceById(int id)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var workspace = await _repo.GetWorkspaceById(id, user.Id);
      if (workspace == null) return NotFound();

      return Ok(workspace);
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<MinimalWorkspaceResponse>> CreateWorkspace(CreateWorkspaceRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();
      
      if (request.Name == "")
        return BadRequest("Name is required");

      if (!request.MemberIds.Contains(user.Id))
        request.MemberIds.Add(user.Id);

      var response = await _repo.CreateWorkspace(request);
      return CreatedAtAction(nameof(GetWorkspaceById), new { id = response.Id }, response);
    }
  }
}