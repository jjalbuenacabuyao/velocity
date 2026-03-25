using Microsoft.EntityFrameworkCore;
using Npgsql;
using Velocity.Server.Features.WorkLogs;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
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

var builder = WebApplication.CreateBuilder(args);

IssueMappings.Register();

var connectionString = GetConnectionString(builder.Configuration);
if (string.IsNullOrWhiteSpace(connectionString))
  throw new InvalidOperationException("Missing database configuration. Set ConnectionStrings:DefaultConnection or Database:Host/Name/Username/Password.");

var allowedCorsOrigins = builder.Configuration
  .GetSection("Cors:AllowedOrigins")
  .Get<string[]>()?
  .Where(origin => !string.IsNullOrWhiteSpace(origin))
  .ToArray() ?? [];

builder.Services.AddDbContext<DataContext>(
  options => options.UseNpgsql(connectionString)
);

builder.Services.AddCors(options =>
{
  options.AddPolicy("app", policy =>
  {
    var corsOrigins = allowedCorsOrigins;
    if (corsOrigins.Length == 0 && builder.Environment.IsDevelopment())
      corsOrigins = ["http://localhost:4200"];

    if (corsOrigins.Contains("*"))
    {
      policy.SetIsOriginAllowed(_ => true)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();

      return;
    }

    if (corsOrigins.Length > 0)
    {
      policy.WithOrigins(corsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    }
  });
});

var supabaseSection = builder.Configuration.GetSection("Supabase");
var issuer = supabaseSection["Issuer"];
var audience = supabaseSection["Audience"];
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
builder.Services.AddSignalR();
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
  options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
  options.KnownIPNetworks.Clear();
  options.KnownProxies.Clear();
});

var app = builder.Build();

if (app.Configuration.GetValue<bool>("Database:ApplyMigrationsOnStartup"))
{
  using var scope = app.Services.CreateScope();
  var dbContext = scope.ServiceProvider.GetRequiredService<DataContext>();
  dbContext.Database.Migrate();
}

app.UseForwardedHeaders();
app.UseExceptionHandler("/error");
app.UseRouting();
app.UseCors("app");
app.UseAuthentication();
app.UseAuthorization();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapControllers();
app.MapHub<IssuesHub>(IssuesHub.RoutePattern);
app.MapHub<WorkLogsHub>(WorkLogsHub.RoutePattern);

app.Run();

static string? GetConnectionString(IConfiguration configuration)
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
