namespace Velocity.Application.Common.Abstractions;

public interface ICurrentUserProvider
{
  string? GetEmail();
}
