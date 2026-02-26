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
    public async Task<ActionResult<IEnumerable<WorkLogResponse>>> GetWorkLogs(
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
      return Ok(workLogs);
    }

    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkLogResponse>> GetById(int id)
    {
      var workLog = await _repo.GetWorkLogById(id);
      if (workLog == null) return NotFound();

      return Ok(workLog);
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<WorkLogResponse>> Create(CreateWorkLogRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      request.UserId = user.Id;

      if(request.Title == "")
        return BadRequest("Title cannot be empty.");
      
      if (request.StartDate > request.EndDate)
        return BadRequest("StartDate cannot be greater than EndDate.");

      var created = await _repo.AddWorkLog(request);

      return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    [Authorize]
    public async Task<ActionResult<WorkLogResponse>> Update(int id, UpdateWorkLogRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await _userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();
      
      var existingWorkLog = await _repo.GetWorkLogById(id);
      if (existingWorkLog == null) return NotFound();
      if (existingWorkLog.UserId != user.Id) return Unauthorized();

      var updated = await _repo.UpdateWorkLog(request, user.Id);
      if (updated == null) return NotFound();

      return Ok(updated);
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