using Mapster;
using Velocity.Domain.Entities;

namespace Velocity.Infrastructure.Features.Issues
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
