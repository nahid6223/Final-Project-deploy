using System;
using System.IO;
using System.Threading.Tasks;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Settings;

namespace Movie.Infrustructure.Services
{
    /// <summary>AWS S3-backed <see cref="IFileStorageService"/>. Objects are uploaded to the
    /// configured bucket under a per-use-case prefix and returned as public HTTPS URLs. Public
    /// read is granted by the bucket's policy (not per-object ACLs), so this sets no ACL.</summary>
    public class S3FileStorageService : IFileStorageService
    {
        private readonly IAmazonS3 _s3;
        private readonly AwsSettings _settings;

        public S3FileStorageService(IAmazonS3 s3, IOptions<AwsSettings> settings)
        {
            _s3 = s3;
            _settings = settings.Value;
        }

        public async Task<string> UploadAsync(Stream fileStream, string fileName, string contentType, string keyPrefix)
        {
            var ext = Path.GetExtension(fileName ?? string.Empty);
            var key = $"{keyPrefix.Trim('/')}/{Guid.NewGuid():N}{ext}";

            await _s3.PutObjectAsync(new PutObjectRequest
            {
                BucketName = _settings.BucketName,
                Key = key,
                InputStream = fileStream,
                ContentType = contentType,
                // No per-object ACL: the bucket has ACLs disabled (Object Ownership = bucket-owner
                // enforced). Public read is granted by the bucket policy instead.
                AutoCloseStream = true,
            });

            // Virtual-hosted–style, region-scoped URL (works for buckets outside us-east-1).
            return $"https://{_settings.BucketName}.s3.{_settings.Region}.amazonaws.com/{key}";
        }
    }
}
