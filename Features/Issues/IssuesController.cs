using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Projects;
using Velocity.Server.Features.Issues.Realtime;
using Velocity.Server.Features.Users;

namespace Velocity.Server.Features.Issues
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize(Policy = "ProjectMember")]
  public class IssuesController(
    IIssueRepository issueRepository, 
    IProjectRepository projectRepository,
    IIssueRealtimeNotifier issueRealtimeNotifier,
    IUserRepository userRepo
  ) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<MinimalIssueResponse>>> GetIssuesByProjectId(
      [FromQuery] int projectId
    )
    {
      var issues = await issueRepository.GetIssuesByProjectId(projectId);
      return Ok(issues);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<IssueResponse>> GetIssueByIdAndProjectId(
      int id,
      [FromQuery] int projectId
    )
    {
      var issue = await issueRepository.GetIssueByIdAndProjectId(id, projectId);
      if (issue == null) return NotFound();

      return Ok(issue);
    }

    [HttpPost]
    public async Task<ActionResult<MinimalIssueResponse>> CreateIssue(CreateIssueRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      if (request.ProjectId == 0) return BadRequest("Project is required");
      var project = await projectRepository.GetProjectById(request.ProjectId);
      if (project == null) return BadRequest("Project does not exist");

      if (request.Title == "") return BadRequest("Title is required");
      if (request.Description == "") return BadRequest("Description is required");
      if (request.StartDate > request.EndDate) return BadRequest("Invalid start date");

      var issue = await issueRepository.CreateIssue(request, user.Id);
      await issueRealtimeNotifier.NotifyIssueCreated(issue);

      return CreatedAtAction(
        nameof(GetIssueByIdAndProjectId), 
        new { issue.Id, projectId = request.ProjectId }, 
        issue
      );
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<MinimalIssueResponse>> UpdateIssue(int id, UpdateIssueRequest request)
    {
      var updated = await issueRepository.UpdateIssue(id, request);
      if (updated == null) return NotFound();

      await issueRealtimeNotifier.NotifyIssueUpdated(updated);

      return Ok(updated.Issue);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteIssue(int id, [FromQuery] int projectId)
    {
      var removedIssue = await issueRepository.DeleteIssue(id, projectId);
      if (removedIssue == null) return NotFound();

      await issueRealtimeNotifier.NotifyIssueRemoved(removedIssue);

      return NoContent();
    }
  }
}
