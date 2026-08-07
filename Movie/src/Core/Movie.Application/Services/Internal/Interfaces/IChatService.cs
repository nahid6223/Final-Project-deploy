using Movie.Application.Dtos.Chat;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IChatService
    {
        /// <summary>
        /// Run one assistant turn: takes the recent conversation (last ~10 messages, newest last)
        /// and returns the assistant's reply, driving Gemini's tool-calling loop against REEL's
        /// catalog + custom-list services. userId scopes any list actions to the caller.
        /// <paramref name="isAdmin"/> is resolved server-side from the caller's JWT and gates
        /// admin-only tools (e.g. the daily summary) — the model is never trusted to self-restrict.
        /// </summary>
        Task<string> SendMessageAsync(Guid userId, bool isAdmin, IReadOnlyList<ChatMessageDto> messages);
    }
}
