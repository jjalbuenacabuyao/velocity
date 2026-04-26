using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Velocity.Api.Features.Projects
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class ProjectsController(IProjectService projectService) : ControllerBase
  {
    [HttpGet]
    public async Task<ActionResult<IEnumerable<MinimalProjectResponse>>> GetUserProjects()
    {
      return Ok(await projectService.GetUserProjectsAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<MinimalProjectResponse?>> GetProjectById(int id)
    {
      return Ok(await projectService.GetProjectByIdAsync(id));
    }

    [HttpPost]
    public async Task<ActionResult<MinimalProjectResponse>> CreateProject(CreateProjectRequest request)
    {
      var response = await projectService.CreateProjectAsync(request);
      return CreatedAtAction(nameof(GetProjectById), new { id = response.Id }, response);
    }

    [HttpPatch("{projectId:int}/defaults")]
    [Authorize(Policy = "ProjectMember")]
    public async Task<ActionResult<MinimalProjectResponse>> UpdateProjectDefaults(
      int projectId,
      UpdateProjectDefaultsRequest request
    )
    {
      return Ok(await projectService.UpdateProjectDefaultsAsync(projectId, request));
    }
  }
}
