using System.Net;
using System.Text.Json;

namespace Movie.API.Middlewares
{
    public class GlobalExceptionMiddleware
    {
        private readonly RequestDelegate _next;

        public GlobalExceptionMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            try
            {
                await _next(context);
            }
            catch (Exception ex)
            {
                await HandleExceptionAsync(context, ex);
            }
        }

        private static Task HandleExceptionAsync(HttpContext context, Exception exception)
        {
            var statusCode = exception switch
            {
                InvalidOperationException => HttpStatusCode.BadRequest,        // 400
                KeyNotFoundException => HttpStatusCode.NotFound,               // 404
                UnauthorizedAccessException => HttpStatusCode.Unauthorized,    // 401
                _ => HttpStatusCode.InternalServerError                        // 500
            };

            var response = new
            {
                status = (int)statusCode,
                message = exception.Message
            };

            context.Response.ContentType = "application/json";
            context.Response.StatusCode = (int)statusCode;

            return context.Response.WriteAsync(JsonSerializer.Serialize(response));
        }
    }
}
