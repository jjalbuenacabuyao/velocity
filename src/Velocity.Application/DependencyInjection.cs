using Microsoft.Extensions.DependencyInjection;
using Velocity.Application.Common.Abstractions;
using Velocity.Application.Features.Issues;
using Velocity.Application.Features.PriorityLevels;
using Velocity.Application.Features.Projects;
using Velocity.Application.Features.Sprints;
using Velocity.Application.Features.Statuses;
using Velocity.Application.Features.Tags;
using Velocity.Application.Features.Teams;
using Velocity.Application.Features.Users;
using Velocity.Application.Features.WorkLogs;
using Velocity.Application.Features.Workspaces;

namespace Velocity.Application;

public static class DependencyInjection
{
  public static IServiceCollection AddApplication(this IServiceCollection services)
  {
    services.AddScoped<ICurrentUserService, CurrentUserService>();
    services.AddScoped<IIssueService, IssueService>();
    services.AddScoped<IPriorityLevelService, PriorityLevelService>();
    services.AddScoped<IProjectService, ProjectService>();
    services.AddScoped<ISprintService, SprintService>();
    services.AddScoped<IStatusService, StatusService>();
    services.AddScoped<ITagService, TagService>();
    services.AddScoped<ITeamService, TeamService>();
    services.AddScoped<IUserService, UserService>();
    services.AddScoped<IWorkLogService, WorkLogService>();
    services.AddScoped<IWorkspaceService, WorkspaceService>();

    return services;
  }
}
