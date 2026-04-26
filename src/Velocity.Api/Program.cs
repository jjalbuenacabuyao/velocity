using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Velocity.Api.Authorization.Handlers;
using Velocity.Api.Authorization.Requirements;
using Velocity.Api.Common.Authentication;
using Velocity.Api.Features.Issues.Realtime;
using Velocity.Api.Features.WorkLogs.Realtime;
using Velocity.Application;
using Velocity.Application.Common.Abstractions;
using Velocity.Infrastructure;
using Velocity.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);

var allowedCorsOrigins = builder.Configuration
  .GetSection("Cors:AllowedOrigins")
  .Get<string[]>()?
  .Where(origin => !string.IsNullOrWhiteSpace(origin))
  .ToArray() ?? [];

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserProvider, HttpContextCurrentUserProvider>();
builder.Services.AddScoped<IAuthorizationHandler, ProjectMemberHandler>();
builder.Services.AddScoped<IIssueRealtimeNotifier, IssueRealtimeNotifier>();
builder.Services.AddScoped<IWorkLogRealtimeNotifier, WorkLogRealtimeNotifier>();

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
