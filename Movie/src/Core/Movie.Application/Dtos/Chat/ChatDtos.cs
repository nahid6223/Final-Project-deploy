using System.Collections.Generic;

namespace Movie.Application.Dtos.Chat
{
    /// <summary>One turn of the (client-held) conversation. Role is "user" or "assistant".</summary>
    public record ChatMessageDto(string Role, string Content);

    /// <summary>Frontend sends the last few messages each call (no server-side history).</summary>
    public record ChatRequestDto(List<ChatMessageDto> Messages);

    public record ChatResponseDto(string Reply);
}
