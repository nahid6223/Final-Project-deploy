namespace Movie.Application.Settings
{
    /// <summary>Google Gemini API config. Bound from the "Gemini" section (User Secrets in dev).</summary>
    public class GeminiSettings
    {
        public string ApiKey { get; set; } = string.Empty;
    }
}
