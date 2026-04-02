using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Projects
{
  public class ProjectRepository(DataContext context) : IProjectRepository
  {

    public async Task<MinimalProjectResponse?> GetProjectById(int id)
    {
      return await context.Projects
        .Where(p => p.Id == id)
        .ProjectToType<MinimalProjectResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<MinimalProjectResponse>> GetProjectsByUserId(int userId)
    {
      return await context.Projects
        .Where(p =>
          p.ProjectLeadId == userId ||
          p.Members.Any(m => m.Id == userId)
        )
        .ProjectToType<MinimalProjectResponse>()
        .ToListAsync();
    }

    public async Task<IEnumerable<UserResponse>> GetProjectMembers(int projectId)
    {
      return await context.Projects
        .Where(p => p.Id == projectId)
        .SelectMany(p => p.Members)
        .ProjectToType<UserResponse>()
        .ToListAsync();
    }

    public async Task<MinimalProjectResponse> CreateProject(CreateProjectRequest request, int userId)
    {
      var currentUser = await context.Users.FindAsync(userId);
      if (currentUser == null)
        throw new ArgumentException("User does not exist");

      var newProject = request.Adapt<Project>();
      newProject.CreatedBy = currentUser.Id;
      newProject.Members.Add(currentUser);

      context.Projects.Add(newProject);
      await context.SaveChangesAsync();
      return newProject.Adapt<MinimalProjectResponse>();
    }

    public async Task<MinimalProjectResponse?> UpdateProjectDefaults(int projectId, UpdateProjectDefaultsRequest request)
    {
      var project = await context.Projects.FirstOrDefaultAsync(p => p.Id == projectId);
      if (project == null) return null;

      if (request.DefaultStatusId.HasValue)
      {
        project.DefaultStatusId = request.DefaultStatusId;
      }

      if (request.DefaultPriorityLevelId.HasValue)
      {
        project.DefaultPriorityLevelId = request.DefaultPriorityLevelId;
      }

      await context.SaveChangesAsync();

      return project.Adapt<MinimalProjectResponse>();
    }

    public Task<bool> IsUserProjectMember(int projectId, int userId)
    {
      return context.Projects
          .Where(p => p.Id == projectId)
          .AnyAsync(p => p.Members.Any(u => u.Id == userId));
    }
  }
}
