using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Tags
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class TagsController(ITagService tagService) : ControllerBase
  {
    [HttpGet("{id:int}")]
    public async Task<ActionResult<TagResponse>> GetTagById(int id, [FromQuery] int workspaceId)
    {
      return Ok(await tagService.GetTagByIdAsync(id, workspaceId));
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TagResponse>>> GetTagsByWorkspaceId([FromQuery] int workspaceId)
    {
      return Ok(await tagService.GetTagsByWorkspaceIdAsync(workspaceId));
    }

    [HttpPost]
    public async Task<ActionResult<TagResponse>> CreateTag(CreateTagRequest request)
    {
      var tag = await tagService.CreateTagAsync(request);
      return CreatedAtAction(nameof(GetTagById), new { id = tag.Id, workspaceId = tag.WorkspaceId }, tag);
    }
  }
}
