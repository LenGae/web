namespace SecureNetClient;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();

        var apiUrl = Environment.GetEnvironmentVariable("SECURENET_API_URL") ?? "http://127.0.0.1:3001";
        var dataDir = Environment.GetEnvironmentVariable("SECURENET_DATA_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SecureNetClient");

        bool startMinimized = args.Contains("--minimized", StringComparer.OrdinalIgnoreCase);
        bool readOnlyAutostart = args.Contains("--no-autostart-write", StringComparer.OrdinalIgnoreCase);
        string? capturePath = GetArgValue(args, "--capture");
        string? autoDemoCreds = GetArgValue(args, "--demo-auth");
        var apiArg = GetArgValue(args, "--api");
        if (!string.IsNullOrWhiteSpace(apiArg)) apiUrl = apiArg;

        using var form = new MainForm(apiUrl, dataDir, startMinimized, readOnlyAutostart, capturePath, autoDemoCreds);
        Application.Run(form);
    }

    private static string? GetArgValue(string[] args, string flag)
    {
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (string.Equals(args[i], flag, StringComparison.OrdinalIgnoreCase))
                return args[i + 1];
        }
        return null;
    }
}
