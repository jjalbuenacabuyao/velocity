using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

public class DataContext(DbContextOptions<DataContext> options) : DbContext(options)
{
  public DbSet<User> Users => Set<User>();
  public DbSet<Team> Teams => Set<Team>();
  public DbSet<WorkLog> WorkLogs => Set<WorkLog>();
  public DbSet<Workspace> Workspaces => Set<Workspace>();
}