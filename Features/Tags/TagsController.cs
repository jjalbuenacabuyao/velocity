using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Velocity.Server.Features.Projects;
using Velocity.Server.Features.Users;

namespace Velocity.Server.Features.Tags
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize(Policy = "ProjectMember")]
  public class TagsController(
    ITagRepository repo, 
    IProjectRepository projectRepo,
    IUserRepository userRepo
  ) : ControllerBase
  {
    [HttpGet("{id:int}")]
    public async Task<ActionResult<TagResponse>> GetTagById(int id, [FromQuery] int projectId)
    {
      if (id <= 0) return BadRequest("Invalid id");
      if (projectId <= 0) return BadRequest("Invalid project id");

      var tag = await repo.GetTagById(id);
      if (tag == null || tag.ProjectId != projectId) return NotFound();

      return Ok(tag);
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TagResponse>>> GetTagsByProjectId([FromQuery] int projectId)
    {
      if (projectId <= 0) return BadRequest("Invalid project id");

      var project = await projectRepo.GetProjectById(projectId);
      if (project == null) return BadRequest("Invalid project id");

      var tags = await repo.GetTagsByProjectId(projectId);
      return Ok(tags);
    }

    [HttpPost]
    public async Task<ActionResult<TagResponse>> CreateTag(CreateTagRequest request)
    {
      var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      if (userEmail == null) return Unauthorized();

      var user = await userRepo.GetMe(userEmail);
      if (user == null) return Unauthorized();

      if (request.Title == "") return BadRequest("Title is required");
      if (request.Color == "") return BadRequest("Color is required");
      if (request.ProjectId <= 0) return BadRequest("Invalid project id");

      var project = await projectRepo.GetProjectById(request.ProjectId);
      if (project == null) return BadRequest("Invalid project id");

      var tag = await repo.CreateTag(request, user.Id);
      return CreatedAtAction(nameof(GetTagById), new { id = tag.Id, projectId = tag.ProjectId }, tag);
    }
  }
}
