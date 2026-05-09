using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Issues
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize(Policy = "ProjectMember")]
  public class IssuesController(IIssueService issueService) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<MinimalIssueResponse>>> GetIssuesByProjectId(
      [FromQuery] int projectId
    )
    {
      return Ok(await issueService.GetIssuesByProjectIdAsync(projectId));
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<MinimalIssueResponse>>> GetIssuesByTeamId(
      [FromQuery] int teamId
    )
    {
      return Ok(await issueService.GetIssuesByTeamIdAsync(teamId));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<IssueResponse>> GetIssueByIdAndProjectId(
      int id,
      [FromQuery] int projectId
    )
    {
      return Ok(await issueService.GetIssueByIdAndProjectIdAsync(id, projectId));
    }

    [HttpPost]
    public async Task<ActionResult<MinimalIssueResponse>> CreateIssue(CreateIssueRequest request)
    {
      var issue = await issueService.CreateIssueAsync(request);

      return CreatedAtAction(
        nameof(GetIssueByIdAndProjectId),
        new { issue.Id, projectId = request.ProjectId },
        issue
      );
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<MinimalIssueResponse>> UpdateIssue(int id, UpdateIssueRequest request)
    {
      return Ok(await issueService.UpdateIssueAsync(id, request));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteIssue(int id, [FromQuery] int projectId)
    {
      await issueService.DeleteIssueAsync(id, projectId);
      return NoContent();
    }
  }
}
