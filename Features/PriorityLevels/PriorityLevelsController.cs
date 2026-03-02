using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Projects;

namespace Velocity.Server.Features.PriorityLevels
{
  [ApiController]
  [Route("api/[controller]")]
  public class PriorityLevelsController(IPriorityLevelRepository repo, IProjectRepository projectRepo) : ControllerBase
  {
    [Authorize(Policy = "ProjectMember")]
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PriorityLevelResponse>>> GetPriorityLevelsByProjectId(
      [FromQuery] int projectId
    )
    {
      if (projectId <= 0) return BadRequest("Invalid project id");
      
      var project = await projectRepo.GetProjectById(projectId);
      if (project == null) return BadRequest("Invalid project id");

      var priorityLevels = await repo.GetPriorityLevelsByProjectId(projectId);
      return Ok(priorityLevels);
    }

    [Authorize(Policy = "ProjectMember")]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<PriorityLevelResponse>> GetPriorityLevelById(int id)
    {
      if (id <= 0) return BadRequest("Invalid id");

      var priorityLevel = await repo.GetPriorityLevelById(id);
      if (priorityLevel == null) return NotFound();

      return Ok(priorityLevel);
    }

    [Authorize(Policy = "ProjectMember")]
    [HttpPost]
    public async Task<ActionResult<PriorityLevelResponse>> CreatePriorityLevel(CreatePriorityLevelRequest request)
    {
      if (request.ProjectId <= 0) return BadRequest("Invalid project id");
      if (request.Title == "") return BadRequest("Title is required");

      var response = await repo.CreatePriorityLevel(request);
      return CreatedAtAction(nameof(GetPriorityLevelById), new { id = response.Id }, response);
    }
  }
}