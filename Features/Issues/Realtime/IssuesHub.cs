using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Velocity.Server.Features.Projects;
using Velocity.Server.Features.Users;
using Velocity.Server.Features.Users.DTOs;

namespace Velocity.Server.Features.Issues.Realtime
{
  [Authorize]
  public class IssuesHub(
    IUserRepository userRepository,
    IProjectRepository projectRepository
  ) : Hub<IIssuesClient>
  {
    public const string RoutePattern = "/hubs/issues";

    public async Task SubscribeToProject(int projectId)
    {
      var user = await GetCurrentUser();
      var isMember = await projectRepository.IsUserProjectMember(projectId, user.Id);
      if (!isMember)
        throw new HubException("You are not a member of this project's workspace.");

      await Groups.AddToGroupAsync(Context.ConnectionId, GetProjectGroupName(projectId));
    }

    public Task UnsubscribeFromProject(int projectId)
    {
      return Groups.RemoveFromGroupAsync(Context.ConnectionId, GetProjectGroupName(projectId));
    }

    public static string GetProjectGroupName(int projectId)
    {
      return $"issues:project:{projectId}";
    }

    private async Task<UserResponse> GetCurrentUser()
    {
      var email = Context.User?.FindFirstValue(ClaimTypes.Email);
      if (string.IsNullOrWhiteSpace(email))
        throw new HubException("The current user could not be resolved.");

      var user = await userRepository.GetMe(email);
      return user is null ? throw new HubException("The current user could not be resolved.") : user;
    }
  }
}
