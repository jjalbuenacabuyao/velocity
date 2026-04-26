using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Velocity.Application.Features.Projects;
using Velocity.Application.Features.Users;
using Velocity.Domain.Entities;

namespace Velocity.Api.Features.Issues.Realtime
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

    private async Task<User> GetCurrentUser()
    {
      var email = Context.User?.FindFirstValue(ClaimTypes.Email);
      if (string.IsNullOrWhiteSpace(email))
        throw new HubException("The current user could not be resolved.");

      var user = await userRepository.GetByEmailAsync(email);
      return user is null ? throw new HubException("The current user could not be resolved.") : user;
    }
  }
}
