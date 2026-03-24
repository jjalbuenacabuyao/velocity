using Microsoft.EntityFrameworkCore;
using Velocity.Server.Features.WorkLogs;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Velocity.Server.Features.Users;
using Velocity.Server.Features.Workspaces;
using Velocity.Server.Features.Projects;
using Velocity.Server.Authorization.Requirements;
using Microsoft.AspNetCore.Authorization;
using Velocity.Server.Authorization.Handlers;
using Velocity.Server.Features.Issues;
using Velocity.Server.Features.Issues.Realtime;
using Velocity.Server.Features.Statuses;
using Velocity.Server.Features.PriorityLevels;
using Velocity.Server.Features.Tags;
using Velocity.Server.Features.Sprints;
using Velocity.Server.Features.WorkLogs.Realtime;
using Microsoft.AspNetCore.HttpOverrides;

var builder = WebApplication.CreateBuilder(args);

IssueMappings.Register();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
  ?? throw new InvalidOperationException("Missing configuration: ConnectionStrings:DefaultConnection");

builder.Services.AddDbContext<DataContext>(
  options => options.UseNpgsql(connectionString)
);

var configuredCorsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins")
  .Get<string[]>()
  ?.Where(origin => !string.IsNullOrWhiteSpace(origin))
  .Distinct(StringComparer.OrdinalIgnoreCase)
  .ToArray() ?? [];

var allowedCorsOrigins = configuredCorsOrigins.Length > 0
  ? configuredCorsOrigins
  : builder.Environment.IsDevelopment()
      ? ["http://localhost:4200"]
      : [];

builder.Services.AddCors(options =>
{
  options.AddPolicy("app", policy =>
  {
    if (allowedCorsOrigins.Length > 0)
    {
      policy.WithOrigins(allowedCorsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();

      return;
    }

    policy.AllowAnyHeader()
          .AllowAnyMethod();
  });
});

var supabaseSection = builder.Configuration.GetSection("Supabase");
var issuer = supabaseSection["Issuer"];
var audience = supabaseSection["Audience"] ?? "authenticated";
if (string.IsNullOrWhiteSpace(issuer))
  throw new InvalidOperationException("Missing configuration: Supabase:Issuer");
builder.Services
    .AddAuthentication(options =>
    {
      options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
      options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
      options.Authority = issuer;
      options.TokenValidationParameters = new TokenValidationParameters
      {
        ValidateIssuer = true,
        ValidIssuer = issuer,

        ValidateAudience = true,
        ValidAudience = audience,

        ValidateLifetime = true
      };

      options.Events = new JwtBearerEvents
      {
        OnMessageReceived = context =>
        {
          var accessToken = context.Request.Query["access_token"];
          var path = context.HttpContext.Request.Path;

          if (!string.IsNullOrWhiteSpace(accessToken) &&
            (path.StartsWithSegments(IssuesHub.RoutePattern) ||
             path.StartsWithSegments(WorkLogsHub.RoutePattern)))
          {
            context.Token = accessToken;
          }

          return Task.CompletedTask;
        }
      };
    });
builder.Services.AddAuthorizationBuilder()
  .AddPolicy("ProjectMember", policy =>
  {
    policy.RequireAuthenticatedUser();
    policy.AddRequirements(new ProjectMemberRequirement());
  });

builder.Services.AddScoped<IAuthorizationHandler, ProjectMemberHandler>();
builder.Services.AddScoped<IWorkLogRepository, WorkLogRepository>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IWorkspaceRepository, WorkspaceRepository>();
builder.Services.AddScoped<IProjectRepository, ProjectRepository>();
builder.Services.AddScoped<IIssueRepository, IssueRepository>();
builder.Services.AddScoped<IIssueRealtimeNotifier, IssueRealtimeNotifier>();
builder.Services.AddScoped<IWorkLogRealtimeNotifier, WorkLogRealtimeNotifier>();
builder.Services.AddScoped<IStatusRepository, StatusRepository>();
builder.Services.AddScoped<IPriorityLevelRepository, PriorityLevelRepository>();
builder.Services.AddScoped<ITagRepository, TagRepository>();
builder.Services.AddScoped<ISprintRepository, SprintRepository>();

builder.Services.AddControllers();
builder.Services.AddHealthChecks();
builder.Services.AddSignalR();
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
  options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

  if (builder.Configuration.GetValue<bool>("ForwardedHeaders:TrustAllProxies"))
  {
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
  }
});

var app = builder.Build();

if (builder.Configuration.GetValue("ForwardedHeaders:Enabled", true))
  app.UseForwardedHeaders();

if (!app.Environment.IsDevelopment() && allowedCorsOrigins.Length == 0)
{
  app.Logger.LogWarning(
    "No CORS origins were configured for this environment. Browser clients from other origins will be blocked.");
}

if (builder.Configuration.GetValue<bool>("Deployment:ApplyMigrationsOnStartup"))
{
  var migrationLogger = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger("DatabaseMigration");
  var migrationMaxAttempts = Math.Max(1, builder.Configuration.GetValue("Deployment:MigrationMaxAttempts", 10));
  var migrationRetryDelay = TimeSpan.FromSeconds(
    Math.Max(1, builder.Configuration.GetValue("Deployment:MigrationRetryDelaySeconds", 5)));

  for (var attempt = 1; attempt <= migrationMaxAttempts; attempt++)
  {
    try
    {
      using var scope = app.Services.CreateScope();
      var dbContext = scope.ServiceProvider.GetRequiredService<DataContext>();
      await dbContext.Database.MigrateAsync();
      migrationLogger.LogInformation("Database migrations applied successfully on attempt {Attempt}.", attempt);
      break;
    }
    catch (Exception ex) when (attempt < migrationMaxAttempts)
    {
      migrationLogger.LogWarning(
        ex,
        "Database migration attempt {Attempt} of {MaxAttempts} failed. Retrying in {DelaySeconds} seconds.",
        attempt,
        migrationMaxAttempts,
        migrationRetryDelay.TotalSeconds);
      await Task.Delay(migrationRetryDelay);
    }
  }
}

app.UseExceptionHandler("/error");
app.UseRouting();
app.UseCors("app");
app.UseAuthentication();
app.UseAuthorization();
app.MapHealthChecks("/health");
app.MapControllers();
app.MapHub<IssuesHub>(IssuesHub.RoutePattern);
app.MapHub<WorkLogsHub>(WorkLogsHub.RoutePattern);

app.Run();
