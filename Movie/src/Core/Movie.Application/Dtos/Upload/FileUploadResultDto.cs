namespace Movie.Application.Dtos.Upload
{
    /// <summary>Result of a media upload: the stored object's public URL and its kind
    /// ("image" or "video"), so the client knows which field to fill.</summary>
    public record FileUploadResultDto(string Url, string Kind);
}
