using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public static class WorkspaceMapper
  {
    public static MinimalWorkspaceResponseDto ToMinimalResponseDto(this WorkspaceResponseDto w) => new()
    {
      Id = w.Id,
      Name = w.Name,
      Description = w.Description
    };

    public static IEnumerable<MinimalWorkspaceResponseDto> ToMinimalResponseDto(this IEnumerable<WorkspaceResponseDto> workspaces) =>
        workspaces.Select(w => w.ToMinimalResponseDto());
  }
}