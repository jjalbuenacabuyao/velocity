using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Workspaces;

public class WorkspaceRepository(DataContext context) : IWorkspaceRepository
{
  public async Task<Workspace?> GetByIdAsync(int id, int userId)
  {
    return await context.Workspaces
      .Include(w => w.Members)
      .FirstOrDefaultAsync(w => w.Id == id && w.Members.Any(member => member.Id == userId));
  }

  public async Task<Workspace> CreateAsync(CreateWorkspaceRequest request, int creatorId)
  {
    var memberIds = request.MemberIds?.Distinct().ToArray() ?? [];
    var members = memberIds.Length == 0
      ? []
      : await context.Users
        .Where(u => memberIds.Contains(u.Id))
        .ToListAsync();

    if (memberIds.Length != members.Count)
      throw new ArgumentException("Some MemberIds do not exist");

    var workspace = new Workspace
    {
      Name = request.Name,
      Description = request.Description,
      Members = members
    };

    context.Workspaces.Add(workspace);
    await context.SaveChangesAsync();
    return workspace;
  }

  public async Task<Workspace?> UpdateDefaultsAsync(int workspaceId, UpdateWorkspaceDefaultsRequest request)
  {
    var workspace = await context.Workspaces.FirstOrDefaultAsync(w => w.Id == workspaceId);
    if (workspace is null)
      return null;

    if (request.DefaultStatusId.HasValue)
      workspace.DefaultStatusId = request.DefaultStatusId;

    if (request.DefaultPriorityLevelId.HasValue)
      workspace.DefaultPriorityLevelId = request.DefaultPriorityLevelId;

    await context.SaveChangesAsync();
    return workspace;
  }

  public async Task<User?> AddMemberAsync(int workspaceId, int requesterId, int memberId)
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

    return memberToAdd;
  }

  public Task<bool> IsUserWorkspaceMemberAsync(int workspaceId, int userId)
  {
    return context.Workspaces
      .AnyAsync(w => w.Id == workspaceId && w.Members.Any(m => m.Id == userId));
  }

  public async Task<IEnumerable<int>> GetWorkspaceIdsByUserIdAsync(int userId)
  {
    return await context.Workspaces
      .Where(w => w.Members.Any(m => m.Id == userId))
      .Select(w => w.Id)
      .ToListAsync();
  }
}
