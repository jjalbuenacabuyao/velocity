using Microsoft.AspNetCore.Authorization;

namespace Velocity.Server.Authorization.Requirements
{
  public sealed class ProjectMemberRequirement : IAuthorizationRequirement
  {
    public ProjectMemberRequirement() {}
  }
}