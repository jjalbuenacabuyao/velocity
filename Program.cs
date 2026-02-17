using Microsoft.EntityFrameworkCore;
using Velocity.Server.Features.WorkLogs;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<DataContext>(
  options => options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"))
);

builder.Services.AddCors(options =>
{
  options.AddPolicy("dev", policy =>
      policy.WithOrigins("http://localhost:4200")
            .AllowAnyHeader()
            .AllowAnyMethod());
});

builder.Services.AddScoped<IWorkLogRepository, WorkLogRepository>();

builder.Services.AddControllers();

var app = builder.Build();

app.UseCors("dev");

app.MapControllers();

app.Run();
