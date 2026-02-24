using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

public class DataContext(DbContextOptions<DataContext> options) : DbContext(options)
{
  public DbSet<User> Users => Set<User>();
  public DbSet<Team> Teams => Set<Team>();
  public DbSet<WorkLog> WorkLogs => Set<WorkLog>();
  public DbSet<Workspace> Workspaces => Set<Workspace>();
  public DbSet<Project> Projects => Set<Project>();
  public DbSet<Issue> Issues => Set<Issue>();
  public DbSet<Sprint> Sprints => Set<Sprint>();
  public DbSet<Tag> Tags => Set<Tag>();
  public DbSet<PriorityLevel> PriorityLevels => Set<PriorityLevel>();
  public DbSet<Status> Statuses => Set<Status>();
}