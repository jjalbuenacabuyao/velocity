using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Users;
using Velocity.Server.Models;

namespace Velocity.Server.Features.WorkLogs
{
  [ApiController]
  [Route("api/[controller]")]
  public class WorkLogsController : ControllerBase
  {
    private readonly IWorkLogRepository _repo;
    private readonly IUserRepository _userRepo;
    public WorkLogsController(IWorkLogRepository repository, IUserRepository userRepository)
    {
      _repo = repository;
      _userRepo = userRepository;
    }

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IEnumerable<WorkLogResponseDto>>> GetWorkLogs(
      [FromQuery] DateTime startDate,
      [FromQuery] DateTime endDate
    )
    {
      if (startDate > endDate)
        return BadRequest("startDate cannot be greater than endDate.");

      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var workLogs = await _repo.GetWorkLogs(user.Id, startDate, endDate);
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
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      if(dto.Title == "" || dto.Description == "")
        return BadRequest("Title and Description cannot be empty.");
      
      if (dto.StartDate > dto.EndDate)
        return BadRequest("StartDate cannot be greater than EndDate.");

      var entity = new WorkLog
      {
        Title = dto.Title,
        StartDate = dto.StartDate,
        EndDate = dto.EndDate,
        Description = dto.Description,
        UserId = user.Id
      };

      var created = await _repo.AddWorkLog(entity);

      var response = created.ToResponseDto();

      return CreatedAtAction(nameof(GetById), new { id = response.Id }, response);
    }

    [HttpPut("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkLogResponseDto>> Update(int id, UpdateWorkLogDto dto)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();
      
      var existingWorkLog = await _repo.GetWorkLogById(id);
      if (existingWorkLog == null) return NotFound();
      if (existingWorkLog.UserId != user.Id) return Unauthorized();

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
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      var existingWorkLog = await _repo.GetWorkLogById(id);
      if (existingWorkLog == null) return NotFound();
      if (existingWorkLog.UserId != user.Id) return Unauthorized();
      
      var deleted = await _repo.DeleteWorkLog(id);
      if (!deleted) return NotFound();

      return NoContent();
    }
  }
}