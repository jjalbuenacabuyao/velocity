using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Users;
using Velocity.Server.Features.Workspaces;

namespace Velocity.Server.Features.Sprints
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class SprintsController(
    ISprintRepository sprintRepository,
    IWorkspaceRepository workspaceRepository,
    IUserRepository userRepository
  ) : ControllerBase
  {
    private readonly ISprintRepository sprintRepository = sprintRepository;
    private readonly IWorkspaceRepository workspaceRepository = workspaceRepository;
    private readonly IUserRepository userRepository = userRepository;

    [HttpGet]
    public async Task<ActionResult<IEnumerable<SprintResponse>>> GetSprints([FromQuery] int workspaceId)
    {
      if (workspaceId <= 0) return BadRequest("Invalid workspace id");

      var user = await GetCurrentUserAsync();
      if (user == null) return Unauthorized();

      var workspace = await workspaceRepository.GetWorkspaceById(workspaceId, user.Id);
      if (workspace == null) return NotFound();

      var sprints = await sprintRepository.GetSprintsByWorkspaceId(workspaceId);
      return Ok(sprints);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<SprintResponse>> GetSprintById(int id, [FromQuery] int workspaceId)
    {
      if (id <= 0) return BadRequest("Invalid sprint id");
      if (workspaceId <= 0) return BadRequest("Invalid workspace id");

      var user = await GetCurrentUserAsync();
      if (user == null) return Unauthorized();

      var workspace = await workspaceRepository.GetWorkspaceById(workspaceId, user.Id);
      if (workspace == null) return NotFound();

      var sprint = await sprintRepository.GetSprintByIdAndWorkspaceId(id, workspaceId);
      if (sprint == null) return NotFound();

      return Ok(sprint);
    }

    [HttpPost]
    public async Task<ActionResult<SprintResponse>> CreateSprint(CreateSprintRequest request)
    {
      var user = await GetCurrentUserAsync();
      if (user == null) return Unauthorized();

      var workspace = await workspaceRepository.GetWorkspaceById(request.WorkspaceId, user.Id);
      if (workspace == null) return BadRequest("Workspace does not exist");

      var sprint = await sprintRepository.CreateSprint(request, user.Id);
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
      if (id <= 0) return BadRequest("Invalid sprint id");
      if (workspaceId <= 0) return BadRequest("Invalid workspace id");

      var user = await GetCurrentUserAsync();
      if (user == null) return Unauthorized();

      var workspace = await workspaceRepository.GetWorkspaceById(workspaceId, user.Id);
      if (workspace == null) return NotFound();

      var existingSprint = await sprintRepository.GetSprintByIdAndWorkspaceId(id, workspaceId);
      if (existingSprint == null) return NotFound();

      var startDate = request.StartDate ?? existingSprint.StartDate;
      var endDate = request.EndDate ?? existingSprint.EndDate;
      if (startDate > endDate) return BadRequest("Invalid start date");

      var updatedSprint = await sprintRepository.UpdateSprint(id, workspaceId, request);
      if (updatedSprint == null) return NotFound();

      return Ok(updatedSprint);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteSprint(int id, [FromQuery] int workspaceId)
    {
      if (id <= 0) return BadRequest("Invalid sprint id");
      if (workspaceId <= 0) return BadRequest("Invalid workspace id");

      var user = await GetCurrentUserAsync();
      if (user == null) return Unauthorized();

      var workspace = await workspaceRepository.GetWorkspaceById(workspaceId, user.Id);
      if (workspace == null) return NotFound();

      var deleted = await sprintRepository.DeleteSprint(id, workspaceId);
      if (!deleted) return NotFound();

      return NoContent();
    }

    private async Task<Users.DTOs.UserResponse?> GetCurrentUserAsync()
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return null;

      return await userRepository.GetMe(userEmail);
    }
  }
}
