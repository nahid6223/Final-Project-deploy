using System.IO;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    /// <summary>Object storage for user-uploaded media (backed by AWS S3). Uploads are
    /// public-read; the returned value is the object's public HTTPS URL, stored as-is in the
    /// existing URL columns (ProfilePictureUrl, GroupMessage.Image/VideoUrl, ChannelPost.ImageUrl).</summary>
    public interface IFileStorageService
    {
        /// <summary>
        /// Upload a stream to the bucket under <paramref name="keyPrefix"/> with a collision-proof
        /// key (<c>{keyPrefix}/{guid}{ext}</c>, extension derived from <paramref name="fileName"/>).
        /// Returns the object's public HTTPS URL.
        /// </summary>
        Task<string> UploadAsync(Stream fileStream, string fileName, string contentType, string keyPrefix);
    }
}
