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
        /// </summary>
        Task<string> SendMessageAsync(Guid userId, IReadOnlyList<ChatMessageDto> messages);
    }
}
