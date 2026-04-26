using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.WorkLogs
{
  [ApiController]
  [Route("api/[controller]")]
  public class WorkLogsController(IWorkLogService workLogService) : ControllerBase
  {
    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IEnumerable<WorkLogResponse>>> GetWorkLogs(
      [FromQuery] DateTime startDate,
      [FromQuery] DateTime endDate
    )
    {
      return Ok(await workLogService.GetWorkLogsAsync(startDate, endDate));
    }

    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkLogResponse>> GetById(int id)
    {
      return Ok(await workLogService.GetByIdAsync(id));
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<WorkLogResponse>> Create(CreateWorkLogRequest request)
    {
      var created = await workLogService.CreateAsync(request);
      return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkLogResponse>> Update(int id, UpdateWorkLogRequest request)
    {
      return Ok(await workLogService.UpdateAsync(id, request));
    }

    [HttpDelete("{id:int}")]
    [Authorize]
    public async Task<IActionResult> Delete(int id)
    {
      await workLogService.DeleteAsync(id);
      return NoContent();
    }
  }
}
