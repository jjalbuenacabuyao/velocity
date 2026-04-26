using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Velocity.Application.Common.Exceptions;

[ApiExplorerSettings(IgnoreApi = true)]
public class ErrorController : ControllerBase
{
  [Route("/error")]
  public IActionResult HandleError()
  {
    var exception = HttpContext.Features.Get<IExceptionHandlerFeature>()?.Error;
    if (exception is not null)
    {
      return exception switch
      {
        AppValidationException validation => Problem(
          title: validation.Message,
          statusCode: StatusCodes.Status400BadRequest),
        AppUnauthorizedException unauthorized => Problem(
          title: unauthorized.Message,
          statusCode: StatusCodes.Status401Unauthorized),
        AppNotFoundException notFound => Problem(
          title: notFound.Message,
          statusCode: StatusCodes.Status404NotFound),
        ArgumentException argumentException => Problem(
          title: argumentException.Message,
          statusCode: StatusCodes.Status400BadRequest),
        _ => Problem(
          title: "An unexpected error occurred.",
          statusCode: StatusCodes.Status500InternalServerError)
      };
    }

    return Problem(
        title: "An unexpected error occurred.",
        statusCode: StatusCodes.Status500InternalServerError);
  }
}
