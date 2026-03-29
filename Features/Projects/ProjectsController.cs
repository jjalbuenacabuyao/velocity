using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.PriorityLevels;
using Velocity.Server.Features.Statuses;
using Velocity.Server.Features.Users;
using Velocity.Server.Features.Users.DTOs;

namespace Velocity.Server.Features.Projects
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class ProjectsController(
    IProjectRepository repository,
    IUserRepository userRepository,
    IStatusRepository statusRepository,
    IPriorityLevelRepository priorityLevelRepository
  ) : ControllerBase
  {
    private readonly IProjectRepository _repo = repository;
    private readonly IUserRepository _userRepo = userRepository;
    private readonly IStatusRepository _statusRepo = statusRepository;
    private readonly IPriorityLevelRepository _priorityLevelRepo = priorityLevelRepository;

    [HttpGet]
    public async Task<ActionResult<IEnumerable<MinimalProjectResponse>>> GetUserProjects()
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var projects = await _repo.GetProjectsByUserId(user.Id);
      return Ok(projects);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<MinimalProjectResponse?>> GetProjectById(int id)
    {
      var project = await _repo.GetProjectById(id);
      if (project == null) return NotFound();
      return Ok(project);
    }

    [HttpGet("{id:int}/members")]
    public async Task<ActionResult<IEnumerable<UserResponse>>> GetProjectMembers(int id)
    {
      var members = await _repo.GetProjectMembers(id);
      return Ok(members);
    }

    [HttpPost]
    public async Task<ActionResult<MinimalProjectResponse>> CreateProject(CreateProjectRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      if (request.Name == "" || request.ProjectCode == "" || request.WorkspaceId == 0)
        return BadRequest("Project name, project code, or workspace id cannot be empty");

      var response = await _repo.CreateProject(request, user.Id);
      return CreatedAtAction(nameof(GetProjectById), new { id = response.Id }, response);
    }

    [HttpPatch("{projectId:int}/defaults")]
    [Authorize(Policy = "ProjectMember")]
    public async Task<ActionResult<MinimalProjectResponse>> UpdateProjectDefaults(
      int projectId,
      UpdateProjectDefaultsRequest request
    )
    {
      if (projectId <= 0) return BadRequest("Invalid project id");

      var project = await _repo.GetProjectById(projectId);
      if (project == null) return NotFound();

      if (request.DefaultStatusId.HasValue)
      {
        var status = await _statusRepo.GetStatusById(request.DefaultStatusId.Value);
        if (status == null || status.ProjectId != projectId)
          return BadRequest("Invalid default status id");
      }

      if (request.DefaultPriorityLevelId.HasValue)
      {
        var priorityLevel = await _priorityLevelRepo.GetPriorityLevelById(request.DefaultPriorityLevelId.Value);
        if (priorityLevel == null || priorityLevel.ProjectId != projectId)
          return BadRequest("Invalid default priority level id");
      }

      var response = await _repo.UpdateProjectDefaults(projectId, request);
      if (response == null) return NotFound();

      return Ok(response);
    }
  }
}
