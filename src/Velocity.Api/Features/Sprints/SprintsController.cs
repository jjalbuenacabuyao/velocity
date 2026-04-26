using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Sprints
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class SprintsController(ISprintService sprintService) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<SprintResponse>>> GetSprints([FromQuery] int workspaceId)
    {
      return Ok(await sprintService.GetSprintsAsync(workspaceId));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<SprintResponse>> GetSprintById(int id, [FromQuery] int workspaceId)
    {
      return Ok(await sprintService.GetSprintByIdAsync(id, workspaceId));
    }

    [HttpPost]
    public async Task<ActionResult<SprintResponse>> CreateSprint(CreateSprintRequest request)
    {
      var sprint = await sprintService.CreateSprintAsync(request);
      return CreatedAtAction(
        nameof(GetSprintById),
        new { id = sprint.Id, workspaceId = sprint.WorkspaceId },
        sprint
      );
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<SprintResponse>> UpdateSprint(
      int id,
      [FromQuery] int workspaceId,
      UpdateSprintRequest request
    )
    {
      return Ok(await sprintService.UpdateSprintAsync(id, workspaceId, request));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteSprint(int id, [FromQuery] int workspaceId)
    {
      await sprintService.DeleteSprintAsync(id, workspaceId);
      return NoContent();
    }
  }
}
