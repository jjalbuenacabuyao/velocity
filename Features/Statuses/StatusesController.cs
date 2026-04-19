using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Projects;
using Velocity.Server.Features.Users;

namespace Velocity.Server.Features.Statuses
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize(Policy = "ProjectMember")]
  public class StatusesController(
    IStatusRepository repo, 
    IProjectRepository projectRepo,
    IUserRepository userRepo
  ) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<StatusResponse>>> GetStatusesByProjectId(
      [FromQuery] int projectId
    )
    {
      if (projectId <= 0) return BadRequest("Invalid project id");

      var project = await projectRepo.GetProjectById(projectId);
      if (project == null) return BadRequest("Invalid project id");

      var statuses = await repo.GetStatusesByProjectId(projectId);
      return Ok(statuses);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<StatusResponse?>> GetStatusById(int id)
    {
      if (id <= 0) return BadRequest("Invalid id");

      var status = await repo.GetStatusById(id);
      if (status == null) return NotFound();
      return Ok(status);
    }

    [HttpPost]
    public async Task<ActionResult<StatusResponse>> CreateStatus(CreateStatusRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      if (request.Title == "") return BadRequest("Title is required");
      if (!request.Type.HasValue || !Enum.IsDefined(request.Type.Value))
        return BadRequest("Invalid status type");
      if (request.ProjectId <= 0) return BadRequest("Invalid project id");

      var project = await projectRepo.GetProjectById(request.ProjectId);
      if (project == null) return BadRequest("Invalid project id");

      var status = await repo.CreateStatus(request, user.Id);
      return CreatedAtAction(nameof(GetStatusById), new { id = status.Id }, status);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<StatusResponse>> UpdateStatus(
      int id,
      [FromQuery] int projectId,
      UpdateStatusRequest request
    )
    {
      if (id <= 0) return BadRequest("Invalid id");
      if (projectId <= 0) return BadRequest("Invalid project id");
      if (request.Title == "") return BadRequest("Title is required");
      if (request.Type.HasValue && !Enum.IsDefined(request.Type.Value))
        return BadRequest("Invalid status type");

      var status = await repo.GetStatusById(id);
      if (status == null || status.ProjectId != projectId) return NotFound();

      var response = await repo.UpdateStatus(id, request);
      if (response == null) return NotFound();

      return Ok(response);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteStatus(int id, [FromQuery] int projectId)
    {
      if (id <= 0) return BadRequest("Invalid id");
      if (projectId <= 0) return BadRequest("Invalid project id");

      var status = await repo.GetStatusById(id);
      if (status == null || status.ProjectId != projectId) return NotFound();

      var deleted = await repo.DeleteStatus(id);
      if (!deleted) return NotFound();

      return NoContent();
    }
  }
}
