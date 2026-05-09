using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Application.Features.Teams;

namespace Velocity.Api.Features.Teams;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class TeamsController(ITeamService teamService) : ControllerBase
{
    [HttpGet("{id:int}")]
    public async Task<ActionResult<TeamResponse>> GetTeamById(int id)
    {
        return Ok(await teamService.GetTeamByIdAsync(id));
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TeamResponse>>> GetTeamsByWorkspaceId([FromQuery] int workspaceId)
    {
        return Ok(await teamService.GetTeamsByWorkspaceIdAsync(workspaceId));
    }

    [HttpPost]
    public async Task<ActionResult<TeamResponse>> CreateTeam(CreateTeamRequest request)
    {
        var response = await teamService.CreateTeamAsync(request);
        return CreatedAtAction(nameof(GetTeamById), new { id = response.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<TeamResponse>> UpdateTeam(int id, UpdateTeamRequest request)
    {
        return Ok(await teamService.UpdateTeamAsync(id, request));
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> DeleteTeam(int id)
    {
        await teamService.DeleteTeamAsync(id);
        return NoContent();
    }
}
