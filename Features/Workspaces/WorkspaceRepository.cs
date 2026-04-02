using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Features.Projects;
using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public class WorkspaceRepository(DataContext context) : IWorkspaceRepository
  {
    // This only includes the project where the user is the project lead or member
    public async Task<WorkspaceResponse?> GetWorkspaceById(int id, int userId)
    {
      return await context.Workspaces
        .Where(w => w.Id == id)
        .Select(w => new WorkspaceResponse
        {
          Id = w.Id,
          Name = w.Name,
          Description = w.Description,
          Projects = w.Projects
            .Where(p => p.ProjectLeadId == userId || p.Members.Any(pm => pm.Id == userId))
            .Select(p => new MinimalProjectResponse
            {
              Id = p.Id,
              Name = p.Name,
              Description = p.Description,
              ProjectCode = p.ProjectCode,
              IsPublic = p.IsPublic,
              ProjectLeadId = p.ProjectLeadId,
              DefaultStatusId = p.DefaultStatusId,
              DefaultPriorityLevelId = p.DefaultPriorityLevelId
            })
            .ToList()
        })
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<MinimalWorkspaceResponse>> GetWorkspacesByUserId(int userId)
    {
      return await context.Workspaces
        .Where(w => w.Members.Any(m => m.Id == userId))
        .ProjectToType<MinimalWorkspaceResponse>()
        .ToListAsync();
    }

    public async Task<IEnumerable<UserResponse>?> GetWorkspaceMembers(int workspaceId, int userId)
    {
      var isWorkspaceMember = await context.Workspaces
        .AnyAsync(w => w.Id == workspaceId && w.Members.Any(m => m.Id == userId));

      if (!isWorkspaceMember)
        return null;

      return await context.Workspaces
        .Where(w => w.Id == workspaceId)
        .SelectMany(w => w.Members)
        .ProjectToType<UserResponse>()
        .ToListAsync();
    }

    public async Task<MinimalWorkspaceResponse> CreateWorkspace(CreateWorkspaceRequest request, int creatorId)
    {
      var memberIds = request.MemberIds?.Distinct().ToArray() ?? [];
      var members = memberIds.Length == 0
                ? []
                : await context.Users
                    .Where(u => memberIds.Contains(u.Id))
                    .ToListAsync();

      if (memberIds.Length != members.Count)
      {
        throw new ArgumentException("Some MemberIds do not exist");
      }

      var workspace = new Workspace
      {
        Name = request.Name,
        Description = request.Description,
        Members = members
      };

      context.Workspaces.Add(workspace);
      await context.SaveChangesAsync();
      return workspace.Adapt<MinimalWorkspaceResponse>();
    }

    public async Task<UserResponse?> AddWorkspaceMember(int workspaceId, int requesterId, int memberId)
    {
      var workspace = await context.Workspaces
        .Include(w => w.Members)
        .FirstOrDefaultAsync(w => w.Id == workspaceId);

      if (workspace == null)
        return null;

      if (!workspace.Members.Any(member => member.Id == requesterId))
        return null;

      var memberToAdd = await context.Users.FirstOrDefaultAsync(user => user.Id == memberId);
      if (memberToAdd == null)
        return null;

      if (!workspace.Members.Any(member => member.Id == memberId))
      {
        workspace.Members.Add(memberToAdd);
        await context.SaveChangesAsync();
      }

      return memberToAdd.Adapt<UserResponse>();
    }
  }
}
