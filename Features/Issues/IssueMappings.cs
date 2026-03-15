using Mapster;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Issues
{
  public static class IssueMappings
  {
    public static void Register()
    {
      TypeAdapterConfig<Issue, MinimalIssueResponse>
        .NewConfig()
        .Map(dest => dest.TagIds, src => src.Tags.Select(t => t.Id));
    }
  }
}
