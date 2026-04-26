using Microsoft.AspNetCore.Authorization;

namespace Velocity.Api.Authorization.Requirements
{
  public sealed class ProjectMemberRequirement : IAuthorizationRequirement
  {
    public ProjectMemberRequirement() {}
  }
}