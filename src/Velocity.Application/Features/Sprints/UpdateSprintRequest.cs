using System.ComponentModel.DataAnnotations;

namespace Velocity.Application.Features.Sprints
{
  public class UpdateSprintRequest : IValidatableObject
  {
    public string? Title { get; set; }
    public string? Description { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? Status { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
      if (Title is not null && string.IsNullOrWhiteSpace(Title))
      {
        yield return new ValidationResult(
          "Title is required",
          [nameof(Title)]
        );
      }

      if (Status is not null && string.IsNullOrWhiteSpace(Status))
      {
        yield return new ValidationResult(
          "Status is required",
          [nameof(Status)]
        );
      }

      if (StartDate.HasValue && EndDate.HasValue && StartDate > EndDate)
      {
        yield return new ValidationResult(
          "Invalid start date",
          [nameof(StartDate), nameof(EndDate)]
        );
      }
    }
  }
}
