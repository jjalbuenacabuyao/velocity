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

var builder = WebApplication.CreateBuilder(args);

IssueMappings.Register();

builder.Services.AddDbContext<DataContext>(
  options => options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"))
);

builder.Services.AddCors(options =>
{
  options.AddPolicy("dev", policy =>
      policy.WithOrigins("http://localhost:4200")
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials());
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

var app = builder.Build();

app.UseCors("dev");
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHub<IssuesHub>(IssuesHub.RoutePattern);
app.MapHub<WorkLogsHub>(WorkLogsHub.RoutePattern);
app.UseExceptionHandler("/error");

app.Run();
