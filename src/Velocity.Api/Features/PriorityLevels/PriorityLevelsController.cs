using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.PriorityLevels
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize(Policy = "ProjectMember")]
  public class PriorityLevelsController(IPriorityLevelService priorityLevelService) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PriorityLevelResponse>>> GetPriorityLevelsByProjectId(
      [FromQuery] int projectId
    )
    {
      return Ok(await priorityLevelService.GetPriorityLevelsByProjectIdAsync(projectId));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PriorityLevelResponse>> GetPriorityLevelById(int id)
    {
      return Ok(await priorityLevelService.GetPriorityLevelByIdAsync(id));
    }

    [HttpPost]
    public async Task<ActionResult<PriorityLevelResponse>> CreatePriorityLevel(CreatePriorityLevelRequest request)
    {
      var response = await priorityLevelService.CreatePriorityLevelAsync(request);
      return CreatedAtAction(nameof(GetPriorityLevelById), new { id = response.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<PriorityLevelResponse>> UpdatePriorityLevel(
      int id,
      [FromQuery] int projectId,
      UpdatePriorityLevelRequest request
    )
    {
      return Ok(await priorityLevelService.UpdatePriorityLevelAsync(id, projectId, request));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeletePriorityLevel(int id, [FromQuery] int projectId)
    {
      await priorityLevelService.DeletePriorityLevelAsync(id, projectId);
      return NoContent();
    }
  }
}
