using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Tags
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize(Policy = "ProjectMember")]
  public class TagsController(ITagService tagService) : ControllerBase
  {
    [HttpGet("{id:int}")]
    public async Task<ActionResult<TagResponse>> GetTagById(int id, [FromQuery] int projectId)
    {
      return Ok(await tagService.GetTagByIdAsync(id, projectId));
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TagResponse>>> GetTagsByProjectId([FromQuery] int projectId)
    {
      return Ok(await tagService.GetTagsByProjectIdAsync(projectId));
    }

    [HttpPost]
    public async Task<ActionResult<TagResponse>> CreateTag(CreateTagRequest request)
    {
      var tag = await tagService.CreateTagAsync(request);
      return CreatedAtAction(nameof(GetTagById), new { id = tag.Id, projectId = tag.ProjectId }, tag);
    }
  }
}
