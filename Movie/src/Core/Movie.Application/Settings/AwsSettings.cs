namespace Movie.Application.Settings
{
    /// <summary>Bound from the "AWS" configuration section (User Secrets in dev; appsettings /
    /// env vars in prod). Credentials are never hardcoded.</summary>
    public sealed class AwsSettings
    {
        public string AccessKeyId { get; init; } = string.Empty;
        public string SecretAccessKey { get; init; } = string.Empty;
        public string BucketName { get; init; } = string.Empty;
        public string Region { get; init; } = string.Empty;
    }
}
