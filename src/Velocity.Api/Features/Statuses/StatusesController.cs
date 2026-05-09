using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Statuses
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class StatusesController(IStatusService statusService) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<StatusResponse>>> GetStatusesByWorkspaceId(
      [FromQuery] int workspaceId
    )
    {
      return Ok(await statusService.GetStatusesByWorkspaceIdAsync(workspaceId));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<StatusResponse?>> GetStatusById(int id, [FromQuery] int workspaceId)
    {
      return Ok(await statusService.GetStatusByIdAsync(id, workspaceId));
    }

    [HttpPost]
    public async Task<ActionResult<StatusResponse>> CreateStatus(CreateStatusRequest request)
    {
      var status = await statusService.CreateStatusAsync(request);
      return CreatedAtAction(nameof(GetStatusById), new { id = status.Id, workspaceId = status.WorkspaceId }, status);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<StatusResponse>> UpdateStatus(
      int id,
      [FromQuery] int workspaceId,
      UpdateStatusRequest request
    )
    {
      return Ok(await statusService.UpdateStatusAsync(id, workspaceId, request));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteStatus(int id, [FromQuery] int workspaceId)
    {
      await statusService.DeleteStatusAsync(id, workspaceId);
      return NoContent();
    }
  }
}
