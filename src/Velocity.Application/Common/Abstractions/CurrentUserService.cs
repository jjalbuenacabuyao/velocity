namespace Velocity.Application.Common.Abstractions;

internal sealed class CurrentUserService(
  ICurrentUserProvider currentUserProvider,
  IUserRepository userRepository
) : ICurrentUserService
{
  public async Task<User> GetRequiredCurrentUserAsync()
  {
    var email = currentUserProvider.GetEmail();
    if (string.IsNullOrWhiteSpace(email))
      throw new AppUnauthorizedException("The current user could not be resolved.");

    var user = await userRepository.GetByEmailAsync(email);
    return user ?? throw new AppUnauthorizedException("The current user could not be resolved.");
  }
}
