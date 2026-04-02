using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Projects;
using Velocity.Server.Features.Users;

namespace Velocity.Server.Features.PriorityLevels
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize(Policy = "ProjectMember")]
  public class PriorityLevelsController(
    IPriorityLevelRepository repo, 
    IProjectRepository projectRepo,
    IUserRepository userRepo
  ) : ControllerBase
  {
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

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PriorityLevelResponse>> GetPriorityLevelById(int id)
    {
      if (id <= 0) return BadRequest("Invalid id");

      var priorityLevel = await repo.GetPriorityLevelById(id);
      if (priorityLevel == null) return NotFound();

      return Ok(priorityLevel);
    }

    [HttpPost]
    public async Task<ActionResult<PriorityLevelResponse>> CreatePriorityLevel(CreatePriorityLevelRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      if (request.ProjectId <= 0) return BadRequest("Invalid project id");
      if (request.Title == "") return BadRequest("Title is required");

      var response = await repo.CreatePriorityLevel(request, user.Id);
      return CreatedAtAction(nameof(GetPriorityLevelById), new { id = response.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<PriorityLevelResponse>> UpdatePriorityLevel(
      int id,
      [FromQuery] int projectId,
      UpdatePriorityLevelRequest request
    )
    {
      if (id <= 0) return BadRequest("Invalid id");
      if (projectId <= 0) return BadRequest("Invalid project id");
      if (request.Title == "") return BadRequest("Title is required");

      var priorityLevel = await repo.GetPriorityLevelById(id);
      if (priorityLevel == null || priorityLevel.ProjectId != projectId) return NotFound();

      var response = await repo.UpdatePriorityLevel(id, request);
      if (response == null) return NotFound();

      return Ok(response);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeletePriorityLevel(int id, [FromQuery] int projectId)
    {
      if (id <= 0) return BadRequest("Invalid id");
      if (projectId <= 0) return BadRequest("Invalid project id");

      var priorityLevel = await repo.GetPriorityLevelById(id);
      if (priorityLevel == null || priorityLevel.ProjectId != projectId) return NotFound();

      var deleted = await repo.DeletePriorityLevel(id);
      if (!deleted) return NotFound();

      return NoContent();
    }
  }
}
