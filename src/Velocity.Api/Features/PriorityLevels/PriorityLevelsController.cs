using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.PriorityLevels
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class PriorityLevelsController(IPriorityLevelService priorityLevelService) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PriorityLevelResponse>>> GetPriorityLevelsByWorkspaceId(
      [FromQuery] int workspaceId
    )
    {
      return Ok(await priorityLevelService.GetPriorityLevelsByWorkspaceIdAsync(workspaceId));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PriorityLevelResponse>> GetPriorityLevelById(int id, [FromQuery] int workspaceId)
    {
      return Ok(await priorityLevelService.GetPriorityLevelByIdAsync(id, workspaceId));
    }

    [HttpPost]
    public async Task<ActionResult<PriorityLevelResponse>> CreatePriorityLevel(CreatePriorityLevelRequest request)
    {
      var response = await priorityLevelService.CreatePriorityLevelAsync(request);
      return CreatedAtAction(
        nameof(GetPriorityLevelById),
        new { id = response.Id, workspaceId = response.WorkspaceId },
        response);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<PriorityLevelResponse>> UpdatePriorityLevel(
      int id,
      [FromQuery] int workspaceId,
      UpdatePriorityLevelRequest request
    )
    {
      return Ok(await priorityLevelService.UpdatePriorityLevelAsync(id, workspaceId, request));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeletePriorityLevel(int id, [FromQuery] int workspaceId)
    {
      await priorityLevelService.DeletePriorityLevelAsync(id, workspaceId);
      return NoContent();
    }
  }
}
