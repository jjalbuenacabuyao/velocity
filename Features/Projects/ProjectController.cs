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
    public async Task<ActionResult<IEnumerable<MinimalProjectResponseDto>>> GetUserProjects()
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var projects = await _repo.GetProjectsByUserId(user.Id);
      return Ok(projects.ToMinimalResponseDto());
    }

    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<MinimalProjectResponseDto?>> GetProjectById(int id)
    {
      var project = await _repo.GetProjectById(id);
      if (project == null) return NotFound();
      return Ok(project.ToMinimalResponseDto());
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<MinimalProjectResponseDto>> CreateProject(CreateProjectDto dto)
    {
      if (dto.Name == "" || dto.ProjectCode == "")
        return BadRequest("Project name or project code cannot be empty");

      var project = new Project
      {
        Name = dto.Name,
        Description = dto.Description,
        ProjectCode = dto.ProjectCode,
        IsPublic = dto.IsPublic
      };

      var response = await _repo.CreateProject(project);
      return CreatedAtAction(nameof(GetProjectById), new { id = response.Id }, response);
    }
  }
}