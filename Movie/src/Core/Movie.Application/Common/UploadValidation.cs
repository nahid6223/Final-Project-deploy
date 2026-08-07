using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace Movie.Application.Common
{
    /// <summary>Server-side allow-list for user uploads: images (jpg/png/webp, ≤5MB) and
    /// videos (mp4/mov/webm, ≤50MB). Enforced before anything reaches S3.</summary>
    public static class UploadValidation
    {
        public const long MaxImageBytes = 5 * 1024 * 1024;   // 5 MB
        public const long MaxVideoBytes = 50 * 1024 * 1024;  // 50 MB

        // Content-type → canonical extension. Both are checked so a mismatched extension can't slip through.
        private static readonly Dictionary<string, string[]> ImageTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            ["image/jpeg"] = new[] { ".jpg", ".jpeg" },
            ["image/png"] = new[] { ".png" },
            ["image/webp"] = new[] { ".webp" },
        };

        private static readonly Dictionary<string, string[]> VideoTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            ["video/mp4"] = new[] { ".mp4" },
            ["video/quicktime"] = new[] { ".mov" },
            ["video/webm"] = new[] { ".webm" },
        };

        public enum MediaKind { Image, Video }

        public readonly record struct Result(bool Ok, string? Error, MediaKind Kind, string Extension);

        /// <summary>Validate an upload. <paramref name="allowVideo"/> is false for image-only slots
        /// (avatars, channel posts). Returns Ok plus the resolved kind + normalised extension.</summary>
        public static Result Validate(string? contentType, string? fileName, long length, bool allowVideo)
        {
            if (length <= 0)
                return new(false, "The file is empty.", default, string.Empty);

            var ct = (contentType ?? string.Empty).Trim().ToLowerInvariant();
            var ext = (Path.GetExtension(fileName ?? string.Empty) ?? string.Empty).ToLowerInvariant();

            if (ImageTypes.TryGetValue(ct, out var imgExts))
            {
                if (length > MaxImageBytes)
                    return new(false, $"Image is too large (max {MaxImageBytes / (1024 * 1024)} MB).", MediaKind.Image, Canon(imgExts, ext));
                return new(true, null, MediaKind.Image, Canon(imgExts, ext));
            }

            if (allowVideo && VideoTypes.TryGetValue(ct, out var vidExts))
            {
                if (length > MaxVideoBytes)
                    return new(false, $"Video is too large (max {MaxVideoBytes / (1024 * 1024)} MB).", MediaKind.Video, Canon(vidExts, ext));
                return new(true, null, MediaKind.Video, Canon(vidExts, ext));
            }

            var allowed = allowVideo
                ? "images (jpg, png, webp) or videos (mp4, mov, webm)"
                : "images (jpg, png, webp)";
            return new(false, $"Unsupported file type. Allowed: {allowed}.", default, string.Empty);
        }

        // Trust the content type over the (spoofable) extension, but keep the client's extension
        // when it's one the content type allows; otherwise fall back to the type's canonical one.
        private static string Canon(string[] allowedExts, string ext)
            => allowedExts.Contains(ext) ? ext : allowedExts[0];
    }
}
