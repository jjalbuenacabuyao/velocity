using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Velocity.Application.Features.Users;
using Velocity.Application.Features.Workspaces;
using Velocity.Domain.Entities;

namespace Velocity.Api.Features.WorkLogs.Realtime
{
  [Authorize]
  public class WorkLogsHub(
    IUserRepository userRepository,
    IWorkspaceRepository workspaceRepository
  ) : Hub<IWorkLogsClient>
  {
    public const string RoutePattern = "/hubs/worklogs";

    public async Task SubscribeToWorkspace(int workspaceId)
    {
      var user = await GetCurrentUser();
      var isMember = await workspaceRepository.IsUserWorkspaceMemberAsync(workspaceId, user.Id);

      if (!isMember)
        throw new HubException("You are not a member of this workspace.");

      await Groups.AddToGroupAsync(Context.ConnectionId, GetWorkspaceGroupName(workspaceId));
    }

    public Task UnsubscribeFromWorkspace(int workspaceId)
    {
      return Groups.RemoveFromGroupAsync(Context.ConnectionId, GetWorkspaceGroupName(workspaceId));
    }

    public static string GetWorkspaceGroupName(int workspaceId)
    {
      return $"worklogs:workspace:{workspaceId}";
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
