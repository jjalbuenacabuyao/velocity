using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Server.Features.Statuses
{
  [ApiController]
  [Route("api/[controller]")]
  public class StatusesController(IStatusRepository repo) : ControllerBase
  {
    [Authorize(Policy = "ProjectMember")]
    [HttpGet]
    public async Task<ActionResult<IEnumerable<StatusResponse>>> GetStatusesByProjectId(
      [FromQuery] int projectId
    )
    {
      if (projectId <= 0) return BadRequest("Invalid project id");

      var statuses = await repo.GetStatusesByProjectId(projectId);
      return Ok(statuses);
    }

    [Authorize(Policy = "ProjectMember")]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<StatusResponse?>> GetStatusById(int id)
    {
      if (id <= 0) return BadRequest("Invalid id");

      var status = await repo.GetStatusById(id);
      if (status == null) return NotFound();
      return Ok(status);
    }

    [Authorize(Policy = "ProjectMember")]
    [HttpPost]
    public async Task<ActionResult<StatusResponse>> CreateStatus(CreateStatusRequest request)
    {
      if (request.Title == "") return BadRequest("Title is required");
      if (request.ProjectId <= 0) return BadRequest("Invalid project id");

      var status = await repo.CreateStatus(request);
      return CreatedAtAction(nameof(GetStatusById), new { id = status.Id }, status);
    }
  }
}