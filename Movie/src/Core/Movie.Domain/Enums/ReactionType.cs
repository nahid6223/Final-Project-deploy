namespace Movie.Domain.Enums
{
    /// <summary>The set of reactions a user can leave on a channel post
    /// (one per user per post — picking a new one replaces the previous).
    /// Like stays 0 so pre-existing boolean "likes" migrate to Like by default.</summary>
    public enum ReactionType
    {
        Like = 0,
        Dislike = 1,
        Love = 2,
        Laugh = 3,
        Wow = 4,
        Sad = 5
    }
}
