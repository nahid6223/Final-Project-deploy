using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Movie.Application.Dtos.Group;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.Infrustructure.Realtime
{
    /// <summary>
    /// Real-time group chat. Clients call JoinGroup(groupId) to subscribe to a SignalR
    /// group named "group-{id}" and then receive ReceiveMessage / MessageDeleted / UserTyping.
    /// Sending and deleting persist through IGroupMessageService, then broadcast.
    /// </summary>
    [Authorize]
    public class GroupChatHub : Hub
    {
        private readonly IGroupMessageService _messageService;
        private readonly IGroupMemberService _memberService;

        public GroupChatHub(IGroupMessageService messageService, IGroupMemberService memberService)
        {
            _messageService = messageService;
            _memberService = memberService;
        }

        private Guid UserId() => Guid.Parse(Context.User!.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private string Username() => Context.User?.FindFirstValue(ClaimTypes.Name) ?? "Someone";
        private static string GroupName(Guid groupId) => $"group-{groupId}";

        public async Task JoinGroup(Guid groupId)
        {
            var role = await _memberService.GetRoleAsync(groupId, UserId());
            if (role is null)
                throw new HubException("Bu qrupun üzvü deyilsiniz.");

            // Banned members may still join to READ live messages; SendMessage blocks them.
            await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(groupId));
        }

        public Task LeaveGroup(Guid groupId) =>
            Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName(groupId));

        public async Task SendMessage(Guid groupId, SendGroupMessageDto dto)
        {
            try
            {
                var message = await _messageService.SendAsync(groupId, UserId(), dto);
                await Clients.Group(GroupName(groupId)).SendAsync("ReceiveMessage", message);
            }
            catch (Exception ex)
            {
                throw new HubException(ex.Message);
            }
        }

        public async Task DeleteMessage(Guid messageId)
        {
            try
            {
                var message = await _messageService.DeleteAsync(messageId, UserId());
                await Clients.Group(GroupName(message.GroupId))
                    .SendAsync("MessageDeleted", new
                    {
                        messageId = message.Id,
                        groupId = message.GroupId,
                        deletedByUsername = message.DeletedByUsername
                    });
            }
            catch (Exception ex)
            {
                throw new HubException(ex.Message);
            }
        }

        // Broadcast to everyone else viewing this group's chat; the client throttles calls.
        public Task Typing(Guid groupId) =>
            Clients.OthersInGroup(GroupName(groupId)).SendAsync("UserTyping", new { groupId, username = Username() });
    }
}
