using Mapster;
using Microsoft.EntityFrameworkCore;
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
        .Where(p => p.Workspace != null && p.Workspace.Members.Any(m => m.Id == userId))
        .ProjectToType<MinimalProjectResponse>()
        .ToListAsync();
    }

    public async Task<MinimalProjectResponse> CreateProject(CreateProjectRequest request, int userId)
    {
      var currentUserExists = await context.Users.AnyAsync(user => user.Id == userId);
      if (!currentUserExists)
        throw new ArgumentException("User does not exist");

      var workspaceExists = await context.Workspaces.AnyAsync(workspace => workspace.Id == request.WorkspaceId);
      if (!workspaceExists)
        throw new ArgumentException("Workspace does not exist");

      var isWorkspaceMember = await context.Workspaces
        .AnyAsync(workspace =>
          workspace.Id == request.WorkspaceId &&
          workspace.Members.Any(member => member.Id == userId));

      if (!isWorkspaceMember)
        throw new ArgumentException("User must be a member of the workspace to create a project");

      var newProject = request.Adapt<Project>();
      newProject.CreatedBy = userId;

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
        .AnyAsync(p => p.Workspace != null && p.Workspace.Members.Any(member => member.Id == userId));
    }
  }
}
