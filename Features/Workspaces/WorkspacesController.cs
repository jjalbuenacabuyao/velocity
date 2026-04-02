using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.WorkLogs;
using Velocity.Server.Features.Users;
using Velocity.Server.Features.Users.DTOs;

namespace Velocity.Server.Features.Workspaces
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class WorkspacesController(
    IWorkspaceRepository repository,
    IUserRepository userRepository,
    IWorkLogRepository workLogRepository
  ) : ControllerBase
  {
    private readonly IWorkspaceRepository _repo = repository;
    private readonly IUserRepository _userRepo = userRepository;
    private readonly IWorkLogRepository _workLogRepo = workLogRepository;

    [HttpGet]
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

    [HttpGet("{id:int}/members")]
    public async Task<ActionResult<IEnumerable<UserResponse>>> GetWorkspaceMembers(int id)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var members = await _repo.GetWorkspaceMembers(id, user.Id);
      if (members == null) return NotFound();

      return Ok(members);
    }

    [HttpGet("{id:int}/worklogs")]
    public async Task<ActionResult<IEnumerable<WorkLogResponse>>> GetWorkspaceWorkLogs(
      int id,
      [FromQuery] DateTime startDate,
      [FromQuery] DateTime endDate
    )
    {
      if (startDate > endDate)
        return BadRequest("startDate cannot be greater than endDate.");

      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var workLogs = await _workLogRepo.GetWorkspaceWorkLogs(id, user.Id, startDate, endDate);
      if (workLogs == null) return NotFound();

      return Ok(workLogs);
    }

    [HttpPost]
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

      var response = await _repo.CreateWorkspace(request, user.Id);
      return CreatedAtAction(nameof(GetWorkspaceById), new { id = response.Id }, response);
    }

    [HttpPost("{id:int}/members")]
    public async Task<ActionResult<UserResponse>> AddWorkspaceMember(int id, AddWorkspaceMemberRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      if (request.MemberId <= 0)
        return BadRequest("MemberId is required");

      var response = await _repo.AddWorkspaceMember(id, user.Id, request.MemberId);
      if (response == null) return NotFound();

      return Ok(response);
    }
  }
}
