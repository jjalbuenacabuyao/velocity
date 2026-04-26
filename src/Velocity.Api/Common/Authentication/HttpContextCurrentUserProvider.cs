using System.Security.Claims;
using Velocity.Application.Common.Abstractions;

namespace Velocity.Api.Common.Authentication;

public sealed class HttpContextCurrentUserProvider(IHttpContextAccessor httpContextAccessor) : ICurrentUserProvider
{
  public string? GetEmail()
  {
    return httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.Email);
  }
}
