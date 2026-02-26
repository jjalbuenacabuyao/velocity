using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Users;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Projects
{
  [ApiController]
  [Route("api/[controller]")]
  public class ProjectController : ControllerBase
  {
    private readonly IProjectRepository _repo;
    private readonly IUserRepository _userRepo;

    public ProjectController(IProjectRepository repository, IUserRepository userRepository)
    {
      _repo = repository;
      _userRepo = userRepository;
    }

    [HttpGet]
    [Authorize]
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
    [Authorize]
    public async Task<ActionResult<MinimalProjectResponse?>> GetProjectById(int id)
    {
      var project = await _repo.GetProjectById(id);
      if (project == null) return NotFound();
      return Ok(project);
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<MinimalProjectResponse>> CreateProject(CreateProjectRequest request)
    {
      if (request.Name == "" || request.ProjectCode == "")
        return BadRequest("Project name or project code cannot be empty");

      var response = await _repo.CreateProject(request);
      return CreatedAtAction(nameof(GetProjectById), new { id = response.Id }, response);
    }
  }
}