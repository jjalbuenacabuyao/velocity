using Velocity.Server.Models;

namespace Velocity.Server.Features.Projects
{
  public static class ProjectMapper
  {
    public static MinimalProjectResponseDto ToMinimalResponseDto(this Project p) => new()
    {
      Id = p.Id,
      Name = p.Name,
      Description = p.Description,
      ProjectCode = p.ProjectCode
    };

    public static IEnumerable<MinimalProjectResponseDto> ToMinimalResponseDto(this IEnumerable<Project> projects) =>
        projects.Select(p => p.ToMinimalResponseDto());
  }

}