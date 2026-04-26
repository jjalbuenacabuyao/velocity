using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Statuses
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize(Policy = "ProjectMember")]
  public class StatusesController(IStatusService statusService) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<StatusResponse>>> GetStatusesByProjectId(
      [FromQuery] int projectId
    )
    {
      return Ok(await statusService.GetStatusesByProjectIdAsync(projectId));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<StatusResponse?>> GetStatusById(int id)
    {
      return Ok(await statusService.GetStatusByIdAsync(id));
    }

    [HttpPost]
    public async Task<ActionResult<StatusResponse>> CreateStatus(CreateStatusRequest request)
    {
      var status = await statusService.CreateStatusAsync(request);
      return CreatedAtAction(nameof(GetStatusById), new { id = status.Id }, status);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<StatusResponse>> UpdateStatus(
      int id,
      [FromQuery] int projectId,
      UpdateStatusRequest request
    )
    {
      return Ok(await statusService.UpdateStatusAsync(id, projectId, request));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteStatus(int id, [FromQuery] int projectId)
    {
      await statusService.DeleteStatusAsync(id, projectId);
      return NoContent();
    }
  }
}
