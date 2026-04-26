using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Velocity.Application.Features.Issues;
using Velocity.Application.Features.PriorityLevels;
using Velocity.Application.Features.Projects;
using Velocity.Application.Features.Sprints;
using Velocity.Application.Features.Statuses;
using Velocity.Application.Features.Tags;
using Velocity.Application.Features.Users;
using Velocity.Application.Features.WorkLogs;
using Velocity.Application.Features.Workspaces;
using Velocity.Infrastructure.Features.Issues;
using Velocity.Infrastructure.Features.PriorityLevels;
using Velocity.Infrastructure.Features.Projects;
using Velocity.Infrastructure.Features.Sprints;
using Velocity.Infrastructure.Features.Statuses;
using Velocity.Infrastructure.Features.Tags;
using Velocity.Infrastructure.Features.Users;
using Velocity.Infrastructure.Features.WorkLogs;
using Velocity.Infrastructure.Features.Workspaces;

namespace Velocity.Infrastructure;

public static class DependencyInjection
{
  public static IServiceCollection AddInfrastructure(
    this IServiceCollection services,
    IConfiguration configuration
  )
  {
    IssueMappings.Register();

    var connectionString = GetConnectionString(configuration);
    if (string.IsNullOrWhiteSpace(connectionString))
    {
      throw new InvalidOperationException(
        "Missing database configuration. Set ConnectionStrings:DefaultConnection or Database:Host/Name/Username/Password.");
    }

    services.AddDbContext<DataContext>(options =>
      options.UseNpgsql(
        connectionString,
        npgsqlOptions => npgsqlOptions.MigrationsAssembly(typeof(DataContext).Assembly.FullName)));

    services.AddScoped<IIssueRepository, IssueRepository>();
    services.AddScoped<IIssueQueryService, IssueQueryService>();
    services.AddScoped<IPriorityLevelRepository, PriorityLevelRepository>();
    services.AddScoped<IPriorityLevelQueryService, PriorityLevelQueryService>();
    services.AddScoped<IProjectRepository, ProjectRepository>();
    services.AddScoped<IProjectQueryService, ProjectQueryService>();
    services.AddScoped<ISprintRepository, SprintRepository>();
    services.AddScoped<ISprintQueryService, SprintQueryService>();
    services.AddScoped<IStatusRepository, StatusRepository>();
    services.AddScoped<IStatusQueryService, StatusQueryService>();
    services.AddScoped<ITagRepository, TagRepository>();
    services.AddScoped<ITagQueryService, TagQueryService>();
    services.AddScoped<IUserRepository, UserRepository>();
    services.AddScoped<IUserQueryService, UserQueryService>();
    services.AddScoped<IWorkLogRepository, WorkLogRepository>();
    services.AddScoped<IWorkLogQueryService, WorkLogQueryService>();
    services.AddScoped<IWorkspaceRepository, WorkspaceRepository>();
    services.AddScoped<IWorkspaceQueryService, WorkspaceQueryService>();

    return services;
  }

  private static string? GetConnectionString(IConfiguration configuration)
  {
    var configuredConnectionString = configuration.GetConnectionString("DefaultConnection");
    if (!string.IsNullOrWhiteSpace(configuredConnectionString))
      return configuredConnectionString;

    var databaseSection = configuration.GetSection("Database");
    var host = databaseSection["Host"];
    var database = databaseSection["Name"];
    var username = databaseSection["Username"];
    var password = databaseSection["Password"];

    if (new[] { host, database, username, password }.Any(string.IsNullOrWhiteSpace))
      return null;

    var builder = new NpgsqlConnectionStringBuilder
    {
      Host = host,
      Database = database,
      Username = username,
      Password = password
    };

    if (int.TryParse(databaseSection["Port"], out var port))
      builder.Port = port;

    if (Enum.TryParse<SslMode>(databaseSection["SslMode"], true, out var sslMode))
      builder.SslMode = sslMode;

    return builder.ConnectionString;
  }
}
