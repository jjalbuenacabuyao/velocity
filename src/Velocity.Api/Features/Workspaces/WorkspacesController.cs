using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Workspaces
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class WorkspacesController(IWorkspaceService workspaceService) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<MinimalWorkspaceResponse>>> GetMyWorkspaces()
    {
      return Ok(await workspaceService.GetMyWorkspacesAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<WorkspaceResponse?>> GetWorkspaceById(int id)
    {
      return Ok(await workspaceService.GetWorkspaceByIdAsync(id));
    }

    [HttpGet("{id:int}/members")]
    public async Task<ActionResult<IEnumerable<UserResponse>>> GetWorkspaceMembers(int id)
    {
      return Ok(await workspaceService.GetWorkspaceMembersAsync(id));
    }

    [HttpGet("{id:int}/worklogs")]
    public async Task<ActionResult<IEnumerable<WorkLogResponse>>> GetWorkspaceWorkLogs(
      int id,
      [FromQuery] DateTime startDate,
      [FromQuery] DateTime endDate
    )
    {
      return Ok(await workspaceService.GetWorkspaceWorkLogsAsync(id, startDate, endDate));
    }

    [HttpPost]
    public async Task<ActionResult<MinimalWorkspaceResponse>> CreateWorkspace(CreateWorkspaceRequest request)
    {
      var response = await workspaceService.CreateWorkspaceAsync(request);
      return CreatedAtAction(nameof(GetWorkspaceById), new { id = response.Id }, response);
    }

    [HttpPatch("{id:int}/defaults")]
    public async Task<ActionResult<MinimalWorkspaceResponse>> UpdateWorkspaceDefaults(
      int id,
      UpdateWorkspaceDefaultsRequest request
    )
    {
      return Ok(await workspaceService.UpdateWorkspaceDefaultsAsync(id, request));
    }

    [HttpPost("{id:int}/members")]
    public async Task<ActionResult<UserResponse>> AddWorkspaceMember(int id, AddWorkspaceMemberRequest request)
    {
      return Ok(await workspaceService.AddWorkspaceMemberAsync(id, request));
    }
  }
}
