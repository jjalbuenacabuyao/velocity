using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public static class WorkspaceMapper
  {
    public static WorkspaceResponseDto ToResponseDto(this Workspace w) => new()
    {
      Id = w.Id,
      Name = w.Name,
      Description = w.Description,
      Members = w.Members
    };

    public static IEnumerable<WorkspaceResponseDto> ToResponseDto(this IEnumerable<Workspace> workspaces) =>
        workspaces.Select(w => w.ToResponseDto());

    public static MinimalWorkspaceResponseDto ToMinimalResponseDto(this Workspace w) => new()
    {
      Id = w.Id,
      Name = w.Name,
      Description = w.Description
    };

    public static IEnumerable<MinimalWorkspaceResponseDto> ToMinimalResponseDto(this IEnumerable<Workspace> workspaces) =>
        workspaces.Select(w => w.ToMinimalResponseDto());
  }
}