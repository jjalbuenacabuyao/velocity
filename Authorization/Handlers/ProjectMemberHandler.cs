using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.Filters;
using Velocity.Server.Authorization.Requirements;
using Velocity.Server.Features.Projects;
using Velocity.Server.Features.Users;

namespace Velocity.Server.Authorization.Handlers
{
  public sealed class ProjectMemberHandler(
    IUserRepository userRepository,
    IProjectRepository projectRepository
  ) : AuthorizationHandler<ProjectMemberRequirement>
  {
    protected override async Task HandleRequirementAsync(
      AuthorizationHandlerContext context,
      ProjectMemberRequirement requirement)
    {
      var httpContext = GetHttpContext(context);
      if (httpContext is null)
      {
        context.Fail();
        return;
      }

      var email = context.User.FindFirstValue(ClaimTypes.Email);
      if (string.IsNullOrWhiteSpace(email))
      {
        context.Fail();
        return;
      }

      var user = await userRepository.GetMe(email);
      if (user is null)
      {
        context.Fail();
        return;
      }

      var projectId = await TryGetProjectIdAsync(httpContext);
      if (projectId is null || projectId <= 0)
      {
        context.Fail();
        return;
      }

      var project = await  projectRepository.GetProjectById(projectId.Value);
      if (project is null)
      {
        context.Fail();
        return;
      }

      var isMember = await projectRepository.IsUserProjectMember(project.Id, user.Id);
      if (!isMember)
      {
        context.Fail();
        return;
      }

      context.Succeed(requirement);
    }

    private static HttpContext? GetHttpContext(AuthorizationHandlerContext context)
    {
      if (context.Resource is AuthorizationFilterContext mvc)
        return mvc.HttpContext;

      if (context.Resource is HttpContext httpContext)
        return httpContext;

      return null;
    }

    private static async Task<int?> TryGetProjectIdAsync(HttpContext httpContext)
    {
      // A) Route value: /projects/{projectId}/...
      if (httpContext.Request.RouteValues.TryGetValue("projectId", out var routeVal) &&
        int.TryParse(routeVal?.ToString(), out var routeProjectId))
      {
        return routeProjectId;
      }

      // B) Query string: ?projectId=123
      if (httpContext.Request.Query.TryGetValue("projectId", out var queryVal) &&
        int.TryParse(queryVal.ToString(), out var queryProjectId))
      {
        return queryProjectId;
      }

      // C) Body JSON: { "projectId": 123, ... }
      // Works, but route/query is cleaner. If you rely on this, you must enable buffering.
      if (httpContext.Request.ContentLength is > 0 &&
        httpContext.Request.Body.CanRead &&
        (httpContext.Request.ContentType?.Contains("application/json", StringComparison.OrdinalIgnoreCase) ?? false))
      {
        httpContext.Request.EnableBuffering();

        using var reader = new StreamReader(
          httpContext.Request.Body,
          encoding: Encoding.UTF8,
          detectEncodingFromByteOrderMarks: false,
          bufferSize: 1024,
          leaveOpen: true
        );

        var body = await reader.ReadToEndAsync();
        httpContext.Request.Body.Position = 0;

        if (!string.IsNullOrWhiteSpace(body))
        {
          try
          {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("projectId", out var pid) &&
              pid.ValueKind == JsonValueKind.Number &&
              pid.TryGetInt32(out var bodyProjectId))
            {
              return bodyProjectId;
            }
          }
          catch
          {
            // ignore malformed JSON
          }
        }
      }

      return null;
    }
  }
}