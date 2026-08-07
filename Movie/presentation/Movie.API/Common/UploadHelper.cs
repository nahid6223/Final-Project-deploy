using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Movie.Application.Common;
using Movie.Application.Dtos.Upload;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Common
{
    /// <summary>Shared multipart-upload path: validate the IFormFile (type/size), stream it to
    /// storage under a use-case prefix, and return the public URL + kind. Validation failures
    /// throw InvalidOperationException → 400 via the global exception middleware.</summary>
    public static class UploadHelper
    {
        public static async Task<FileUploadResultDto> UploadAsync(
            IFileStorageService files, IFormFile? file, string keyPrefix, bool allowVideo)
        {
            if (file is null || file.Length == 0)
                throw new System.InvalidOperationException("No file was provided.");

            var v = UploadValidation.Validate(file.ContentType, file.FileName, file.Length, allowVideo);
            if (!v.Ok)
                throw new System.InvalidOperationException(v.Error!);

            await using var stream = file.OpenReadStream();
            var url = await files.UploadAsync(stream, file.FileName, file.ContentType, keyPrefix);
            return new FileUploadResultDto(url, v.Kind.ToString().ToLowerInvariant());
        }
    }
}
