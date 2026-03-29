using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

public class DataContext(DbContextOptions<DataContext> options) : DbContext(options)
{
  public DbSet<User> Users => Set<User>();
  public DbSet<WorkLog> WorkLogs => Set<WorkLog>();
  public DbSet<Workspace> Workspaces => Set<Workspace>();
  public DbSet<Project> Projects => Set<Project>();
  public DbSet<Issue> Issues => Set<Issue>();
  public DbSet<Sprint> Sprints => Set<Sprint>();
  public DbSet<Tag> Tags => Set<Tag>();
  public DbSet<PriorityLevel> PriorityLevels => Set<PriorityLevel>();
  public DbSet<Status> Statuses => Set<Status>();

  protected override void OnModelCreating(ModelBuilder modelBuilder)
  {
    base.OnModelCreating(modelBuilder);

    modelBuilder.Entity<Project>()
        .HasMany(p => p.Statuses)
        .WithOne(s => s.Project)
        .HasForeignKey(s => s.ProjectId)
        .OnDelete(DeleteBehavior.Cascade);

    modelBuilder.Entity<Project>()
        .HasOne(p => p.DefaultStatus)
        .WithMany()
        .HasForeignKey(p => p.DefaultStatusId)
        .OnDelete(DeleteBehavior.SetNull);

    modelBuilder.Entity<Project>()
        .HasMany(p => p.PriorityLevels)
        .WithOne(pl => pl.Project)
        .HasForeignKey(pl => pl.ProjectId)
        .OnDelete(DeleteBehavior.Cascade);

    modelBuilder.Entity<Project>()
        .HasOne(p => p.DefaultPriorityLevel)
        .WithMany()
        .HasForeignKey(p => p.DefaultPriorityLevelId)
        .OnDelete(DeleteBehavior.SetNull);

    // ProjectLead: User (1) -> Projects (many) but WITHOUT an inverse nav on User
    modelBuilder.Entity<Project>()
        .HasOne(p => p.ProjectLead)
        .WithMany() // no navigation like User.LeadProjects
        .HasForeignKey(p => p.ProjectLeadId)
        .OnDelete(DeleteBehavior.SetNull);

    // Members: Project <-> User many-to-many using join table
    modelBuilder.Entity<Project>()
        .HasMany(p => p.Members)
        .WithMany(u => u.Projects)
        .UsingEntity<Dictionary<string, object>>(
            "ProjectMember",
            j => j.HasOne<User>()
                  .WithMany()
                  .HasForeignKey("UserId")
                  .OnDelete(DeleteBehavior.Cascade),
            j => j.HasOne<Project>()
                  .WithMany()
                  .HasForeignKey("ProjectId")
                  .OnDelete(DeleteBehavior.Cascade),
            j =>
            {
              j.HasKey("ProjectId", "UserId");
              j.ToTable("ProjectMembers");
            });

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
