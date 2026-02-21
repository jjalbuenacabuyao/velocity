using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Models;

namespace Velocity.Server.Features.WorkLogs
{
  [ApiController]
  [Route("api/[controller]")]
  public class WorkLogsController : ControllerBase
  {
    private readonly IWorkLogRepository _repo;
    public WorkLogsController(IWorkLogRepository repository)
    {
      _repo = repository;
    }

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IEnumerable<WorkLogResponseDto>>> GetWorkLogs(
      [FromQuery] int userId,
      [FromQuery] DateTime startDate,
      [FromQuery] DateTime endDate
    )
    {
      if (startDate > endDate)
        return BadRequest("startDate cannot be greater than endDate.");

      var workLogs = await _repo.GetWorkLogs(userId, startDate, endDate);
      return Ok(workLogs.ToResponseDto());
    }

    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkLogResponseDto>> GetById(int id)
    {
      var workLog = await _repo.GetWorkLogById(id);
      if (workLog == null) return NotFound();

      return Ok(workLog.ToResponseDto());
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<WorkLogResponseDto>> Create(CreateWorkLogDto dto)
    {
      var entity = new WorkLog
      {
        Title = dto.Title,
        StartDate = dto.StartDate,
        EndDate = dto.EndDate,
        Description = dto.Description,
        UserId = dto.UserId
      };

      var created = await _repo.AddWorkLog(entity);

      var response = created.ToResponseDto();

      return CreatedAtAction(nameof(GetById), new { id = response.Id }, response);
    }

    [HttpPut("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkLogResponseDto>> Update(int id, UpdateWorkLogDto dto)
    {
      var entity = new WorkLog
      {
        Id = id,
        Title = dto.Title,
        StartDate = dto.StartDate,
        Description = dto.Description,
        EndDate = dto.EndDate,
      };

      var updated = await _repo.UpdateWorkLog(entity);
      if (updated == null) return NotFound();

      return Ok(updated.ToResponseDto());
    }

    [HttpDelete("{id:int}")]
    [Authorize]
    public async Task<IActionResult> Delete(int id)
    {
      var deleted = await _repo.DeleteWorkLog(id);
      if (!deleted) return NotFound();

      return NoContent();
    }
  }
}