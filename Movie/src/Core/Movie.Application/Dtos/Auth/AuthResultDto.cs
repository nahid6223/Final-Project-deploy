using System;

namespace Movie.Application.Dtos.Auth
{
    /// <summary>
    /// Internal result of a token-issuing operation (login / refresh). The <see cref="Response"/>
    /// is what gets serialized to the JSON body; the raw <see cref="RefreshToken"/> is set as an
    /// HttpOnly cookie by the controller and must never reach the response body.
    /// </summary>
    public record AuthResultDto(
        AuthResponseDto Response,
        string RefreshToken,
        DateTime RefreshTokenExpiresAt
    );
}
