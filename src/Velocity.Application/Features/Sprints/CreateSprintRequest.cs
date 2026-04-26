using System.ComponentModel.DataAnnotations;

namespace Velocity.Application.Features.Sprints
{
  public class CreateSprintRequest : IValidatableObject
  {
    [Required(AllowEmptyStrings = false, ErrorMessage = "Title is required")]
    public required string Title { get; set; }

    public string Description { get; set; } = string.Empty;

    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }

    [Required(AllowEmptyStrings = false, ErrorMessage = "Status is required")]
    public required string Status { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Invalid workspace id")]
    public int WorkspaceId { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
      if (StartDate > EndDate)
      {
        yield return new ValidationResult(
          "Invalid start date",
          [nameof(StartDate), nameof(EndDate)]
        );
      }
    }
  }
}
