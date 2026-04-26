using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Users;

public interface IUserService
{
  Task<IEnumerable<UserResponse>> GetAllAsync();
  Task<UserResponse> GetMeAsync();
  Task<UserResponse> CreateAsync(CreateUserRequest request);
  Task<UserResponse> SaveMeAsync(UpdateUserRequest request);
}

public sealed class UserService(
  IUserRepository userRepository,
  IUserQueryService userQueryService,
  ICurrentUserService currentUserService
) : IUserService
{
  public Task<IEnumerable<UserResponse>> GetAllAsync()
  {
    return userQueryService.GetAllAsync();
  }

  public async Task<UserResponse> GetMeAsync()
  {
    var currentUser = await currentUserService.GetRequiredCurrentUserAsync();
    var response = await userQueryService.GetByEmailAsync(currentUser.Email);
    return response ?? throw new AppUnauthorizedException("The current user could not be resolved.");
  }

  public async Task<UserResponse> CreateAsync(CreateUserRequest request)
  {
    if (request.Email == "" || request.FirstName == "" || request.LastName == "")
      throw new AppValidationException("Email, firstname, or lastname cannot be empty");

    var user = await userRepository.CreateAsync(request);
    var response = await userQueryService.GetByIdAsync(user.Id);
    return response ?? throw new AppNotFoundException("User not found.");
  }

  public async Task<UserResponse> SaveMeAsync(UpdateUserRequest request)
  {
    if (request.FirstName == "")
      throw new AppValidationException("Firstname cannot be empty");

    if (request.LastName == "")
      throw new AppValidationException("Lastname cannot be empty");

    var currentUser = await currentUserService.GetRequiredCurrentUserAsync();
    var saved = await userRepository.UpdateByEmailAsync(currentUser.Email, request);
    if (saved is null)
      throw new AppUnauthorizedException("The current user could not be resolved.");

    var response = await userQueryService.GetByIdAsync(saved.Id);
    return response ?? throw new AppUnauthorizedException("The current user could not be resolved.");
  }
}
