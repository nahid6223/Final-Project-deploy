namespace Movie.Domain.Enums
{
    public enum GroupVisibility
    {
        Public = 0,   // discoverable + joinable freely
        Private = 1   // not discoverable; joinable only via invite link
    }
}
