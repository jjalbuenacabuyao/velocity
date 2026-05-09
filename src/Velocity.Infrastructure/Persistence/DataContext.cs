using Microsoft.EntityFrameworkCore;
using Velocity.Domain.Entities;

namespace Velocity.Infrastructure.Persistence
{
  public class DataContext(DbContextOptions<DataContext> options) : DbContext(options)
  {
    public DbSet<User> Users => Set<User>();
    public DbSet<WorkLog> WorkLogs => Set<WorkLog>();
    public DbSet<Workspace> Workspaces => Set<Workspace>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<Team> Teams => Set<Team>();
    public DbSet<Issue> Issues => Set<Issue>();
    public DbSet<Sprint> Sprints => Set<Sprint>();
    public DbSet<Tag> Tags => Set<Tag>();
    public DbSet<PriorityLevel> PriorityLevels => Set<PriorityLevel>();
    public DbSet<Status> Statuses => Set<Status>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
      base.OnModelCreating(modelBuilder);

      modelBuilder.Entity<Workspace>()
          .HasMany(w => w.Statuses)
          .WithOne(s => s.Workspace)
          .HasForeignKey(s => s.WorkspaceId)
          .OnDelete(DeleteBehavior.Cascade);

      modelBuilder.Entity<Workspace>()
          .HasOne(w => w.DefaultStatus)
          .WithMany()
          .HasForeignKey(w => w.DefaultStatusId)
          .OnDelete(DeleteBehavior.SetNull);

      modelBuilder.Entity<Workspace>()
          .HasMany(w => w.PriorityLevels)
          .WithOne(pl => pl.Workspace)
          .HasForeignKey(pl => pl.WorkspaceId)
          .OnDelete(DeleteBehavior.Cascade);

      modelBuilder.Entity<Workspace>()
          .HasOne(w => w.DefaultPriorityLevel)
          .WithMany()
          .HasForeignKey(w => w.DefaultPriorityLevelId)
          .OnDelete(DeleteBehavior.SetNull);

      modelBuilder.Entity<Workspace>()
          .HasMany(w => w.Tags)
          .WithOne(t => t.Workspace)
          .HasForeignKey(t => t.WorkspaceId)
          .OnDelete(DeleteBehavior.Cascade);

      modelBuilder.Entity<Workspace>()
          .HasMany(w => w.Teams)
          .WithOne(t => t.Workspace)
          .HasForeignKey(t => t.WorkspaceId)
          .OnDelete(DeleteBehavior.Cascade);

      modelBuilder.Entity<Issue>()
          .HasOne(i => i.Team)
          .WithMany(t => t.Issues)
          .HasForeignKey(i => i.TeamId)
          .OnDelete(DeleteBehavior.Restrict); // Or Cascade, depending on desired behavior

      // ProjectLead: User (1) -> Projects (many) but WITHOUT an inverse nav on User
      modelBuilder.Entity<Project>()
          .HasOne(p => p.ProjectLead)
          .WithMany() // no navigation like User.LeadProjects
          .HasForeignKey(p => p.ProjectLeadId)
          .OnDelete(DeleteBehavior.SetNull);

      modelBuilder.Entity<Issue>()
          .HasMany(i => i.Assignees)
          .WithMany(u => u.Issues)
          .UsingEntity<Dictionary<string, object>>(
              "IssueAssignee",
              j => j.HasOne<User>()
                    .WithMany()
                    .HasForeignKey("UserId")
                    .OnDelete(DeleteBehavior.Cascade),
              j => j.HasOne<Issue>()
                    .WithMany()
                    .HasForeignKey("IssueId")
                    .OnDelete(DeleteBehavior.Cascade),
              j =>
              {
                j.HasKey("IssueId", "UserId");
                j.ToTable("IssueAssignees");
              });
    }
  }
}
