using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using SecureNetClient.Services;

namespace SecureNetClient;

public sealed class MainForm : Form
{
    private const int WM_NCLBUTTONDOWN = 0x00A1;
    private const int HT_CAPTION = 0x0002;
    private const int WM_NCHITTEST = 0x0084;
    private const int HTLEFT = 10, HTRIGHT = 11, HTTOP = 12, HTTOPLEFT = 13, HTTOPRIGHT = 14, HTBOTTOM = 15, HTBOTTOMLEFT = 16, HTBOTTOMRIGHT = 17;
    private const int ResizeGrip = 6;

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, int lParam);

    private readonly ApiBridge _api;
    private readonly WfpKillSwitch _wfp;
    private readonly TunnelService _tunnel;
    private readonly OsIntegration _os;
    private readonly WebView2 _webView;
    private readonly string _userDataDir;
    private readonly bool _startMinimized;
    private readonly string? _capturePath;
    private readonly string? _autoDemoCreds;

    private bool _exiting;
    private bool _webReady;
    private VpnServerDto? _lastKnownServer;

    public MainForm(
        string apiUrl,
        string dataDir,
        bool startMinimized = false,
        bool readOnlyAutostart = false,
        string? capturePath = null,
        string? autoDemoCreds = null)
    {
        _api = new ApiBridge(apiUrl, dataDir);
        _wfp = new WfpKillSwitch();
        _tunnel = new TunnelService(_wfp);
        _userDataDir = Path.Combine(dataDir, "WebView2");
        _startMinimized = startMinimized;
        _capturePath = capturePath;
        _autoDemoCreds = autoDemoCreds;

        FormBorderStyle = FormBorderStyle.None;
        Size = new Size(1140, 720);
        MinimumSize = new Size(920, 600);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(11, 15, 20);
        Padding = new Padding(1);
        Text = "SecureNet Client v2.4";

        _os = new OsIntegration(Handle, readOnlyAutostart);
        _os.ShowWindowRequested += RestoreWindow;
        _os.ToggleVpnRequested += () => BeginInvoke(HandleHotkeyToggleVpn);
        _os.ToggleKillSwitchRequested += () => BeginInvoke(HandleHotkeyToggleKillSwitch);
        _os.ExitRequested += () => BeginInvoke(ExitApplication);

        _tunnel.TelemetryUpdated += snapshot =>
        {
            if (!_webReady || IsDisposed) return;
            try
            {
                BeginInvoke(() =>
                {
                    _os.UpdateTrayState(_tunnel.Connected, _tunnel.ActiveServer?.name, _wfp.IsEnabled);
                    PushEvent("telemetry", snapshot);
                });
            }
            catch { }
        };

        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(11, 15, 20)
        };
        Controls.Add(_webView);

        Load += async (_, _) => await InitializeWebViewAsync();
        Shown += (_, _) =>
        {
            if (_startMinimized)
            {
                Hide();
                _os.Notify("SecureNet Client", "Клиент запущен и работает в системном трее.");
            }
        };
        Paint += (_, e) =>
        {
            using var borderPen = new Pen(Color.FromArgb(29, 40, 54), 1);
            e.Graphics.DrawRectangle(borderPen, 0, 0, Width - 1, Height - 1);
        };
    }

    private async Task InitializeWebViewAsync()
    {
        Directory.CreateDirectory(_userDataDir);
        var env = await CoreWebView2Environment.CreateAsync(null, _userDataDir);
        await _webView.EnsureCoreWebView2Async(env);

        var core = _webView.CoreWebView2;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreDevToolsEnabled = true;

        var uiRoot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        core.SetVirtualHostNameToFolderMapping(
            "securenet.app",
            uiRoot,
            CoreWebView2HostResourceAccessKind.Allow);

        core.WebMessageReceived += async (_, args) => await HandleWebMessageAsync(args.WebMessageAsJson);
        core.NavigationCompleted += async (_, args) =>
        {
            if (!args.IsSuccess) return;
            _webReady = true;
            PushInitialState();
            if (!string.IsNullOrWhiteSpace(_capturePath))
            {
                await RunCaptureSequenceAsync(_capturePath!);
            }
        };

        core.Navigate("https://securenet.app/index.html");
    }

    private void PushInitialState()
    {
        PushEvent("init", new
        {
            telemetry = _tunnel.GetSnapshot(),
            os = new
            {
                autostart = _os.GetAutostartEnabled(),
                minimizeToTray = _os.MinimizeToTray,
                apiBaseUrl = _api.BaseUrl,
                appVersion = "2.4.0",
                platform = "Windows 11 (.NET 8 / WebView2)"
            },
            autoDemoCreds = _autoDemoCreds
        });
    }

    private async Task HandleWebMessageAsync(string rawJson)
    {
        using var doc = JsonDocument.Parse(rawJson);
        var root = doc.RootElement;
        var reqId = root.TryGetProperty("id", out var idEl) ? idEl.GetString() : null;
        var action = root.TryGetProperty("action", out var actEl) ? actEl.GetString() ?? "" : "";
        root.TryGetProperty("payload", out var payload);

        try
        {
            object? result = action switch
            {
                "api" => await HandleApiCallAsync(payload),
                "api:set-url" => HandleSetApiUrl(payload),
                "api:clear-session" => HandleClearSession(),
                "vpn:connect" => await HandleConnectAsync(payload),
                "vpn:disconnect" => HandleDisconnect(),
                "vpn:ping" => await HandlePingAsync(payload),
                "vpn:snapshot" => _tunnel.GetSnapshot(),
                "wfp:toggle" => HandleWfpToggle(payload),
                "os:set-autostart" => HandleSetAutostart(payload),
                "os:set-tray-minimize" => HandleSetTrayMinimize(payload),
                "app:copy" => HandleCopy(payload),
                "window:drag" => HandleDrag(),
                "window:minimize" => HandleMinimize(),
                "window:maximize" => HandleMaximize(),
                "window:close" => HandleCloseAction(),
                "window:exit" => HandleExitAction(),
                _ => new { error = $"Unknown action: {action}" }
            };

            if (!string.IsNullOrEmpty(reqId))
            {
                Reply(reqId!, true, result);
            }
        }
        catch (Exception ex)
        {
            if (!string.IsNullOrEmpty(reqId))
            {
                Reply(reqId!, false, new { message = ex.Message });
            }
        }
    }

    private async Task<object> HandleApiCallAsync(JsonElement payload)
    {
        var method = payload.TryGetProperty("method", out var mEl) ? mEl.GetString() ?? "GET" : "GET";
        var path = payload.TryGetProperty("path", out var pEl) ? pEl.GetString() ?? "/" : "/";
        JsonElement? body = payload.TryGetProperty("body", out var bEl) ? bEl : null;

        var res = await _api.RequestAsync(method, path, body);

        if (res.Ok && path.StartsWith("/vpn/servers", StringComparison.OrdinalIgnoreCase) && res.Data.ValueKind == JsonValueKind.Array)
        {
            var servers = JsonSerializer.Deserialize<List<VpnServerDto>>(res.Data.GetRawText());
            if (servers != null && servers.Count > 0)
            {
                _lastKnownServer = servers.FirstOrDefault(s => s.available_for_user && s.is_premium == 1)
                    ?? servers.FirstOrDefault(s => s.available_for_user)
                    ?? servers[0];
            }
        }

        return new { status = res.Status, ok = res.Ok, data = res.Data };
    }

    private object HandleSetApiUrl(JsonElement payload)
    {
        if (payload.TryGetProperty("baseUrl", out var uEl) && !string.IsNullOrWhiteSpace(uEl.GetString()))
        {
            _api.SetBaseUrl(uEl.GetString()!);
        }
        return new { ok = true, apiBaseUrl = _api.BaseUrl };
    }

    private object HandleClearSession()
    {
        _tunnel.Disconnect();
        _api.ClearSession();
        return new { ok = true };
    }

    private async Task<object> HandleConnectAsync(JsonElement payload)
    {
        VpnServerDto? server = null;
        if (payload.TryGetProperty("server", out var sEl) && sEl.ValueKind == JsonValueKind.Object)
        {
            server = JsonSerializer.Deserialize<VpnServerDto>(sEl.GetRawText());
        }
        server ??= _lastKnownServer;
        if (server == null)
        {
            throw new InvalidOperationException("Нет доступного VPN-сервера для подключения");
        }

        _lastKnownServer = server;
        var proto = payload.TryGetProperty("protocol", out var prEl) ? prEl.GetString() : null;
        await _tunnel.ConnectAsync(server, proto);
        _os.UpdateTrayState(true, server.name, _wfp.IsEnabled);
        _os.Notify("SecureNet: Подключено", $"Туннель {_tunnel.ProtocolMode} установлен: {server.city} ({server.ping_ms} ms)");
        return _tunnel.GetSnapshot();
    }

    private object HandleDisconnect()
    {
        _tunnel.Disconnect();
        _os.UpdateTrayState(false, null, _wfp.IsEnabled);
        _os.Notify("SecureNet: Отключено", "Безопасный канал связи остановлен.");
        return _tunnel.GetSnapshot();
    }

    private async Task<object> HandlePingAsync(JsonElement payload)
    {
        var server = JsonSerializer.Deserialize<VpnServerDto>(payload.GetProperty("server").GetRawText())
            ?? throw new InvalidOperationException("Сервер не задан");
        var ms = await _tunnel.ProbePingAsync(server);
        return new { id_server = server.id_server, ping_ms = ms };
    }

    private object HandleWfpToggle(JsonElement payload)
    {
        var enabled = payload.TryGetProperty("enabled", out var eEl) && eEl.GetBoolean();
        _wfp.SetEnabled(enabled, _tunnel.ActiveServer?.ip_address);
        _os.UpdateTrayState(_tunnel.Connected, _tunnel.ActiveServer?.name, _wfp.IsEnabled);
        _os.Notify(
            "KillSwitch WFP",
            enabled ? "Аварийная блокировка утечек включена." : "Аварийная блокировка отключена.");
        return _tunnel.GetSnapshot();
    }

    private object HandleSetAutostart(JsonElement payload)
    {
        var enabled = payload.TryGetProperty("enabled", out var eEl) && eEl.GetBoolean();
        var ok = _os.SetAutostartEnabled(enabled);
        return new { ok, autostart = _os.GetAutostartEnabled() || enabled };
    }

    private object HandleSetTrayMinimize(JsonElement payload)
    {
        _os.MinimizeToTray = !payload.TryGetProperty("enabled", out var eEl) || eEl.GetBoolean();
        return new { ok = true, minimizeToTray = _os.MinimizeToTray };
    }

    private object HandleCopy(JsonElement payload)
    {
        var text = payload.TryGetProperty("text", out var tEl) ? tEl.GetString() ?? "" : "";
        if (!string.IsNullOrEmpty(text)) Clipboard.SetText(text);
        return new { ok = true };
    }

    private object HandleDrag()
    {
        ReleaseCapture();
        SendMessage(Handle, WM_NCLBUTTONDOWN, HT_CAPTION, 0);
        return new { ok = true };
    }

    private object HandleMinimize()
    {
        WindowState = FormWindowState.Minimized;
        return new { ok = true };
    }

    private object HandleMaximize()
    {
        WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
        return new { ok = true, maximized = WindowState == FormWindowState.Maximized };
    }

    private object HandleCloseAction()
    {
        if (_os.MinimizeToTray)
        {
            Hide();
            _os.Notify("SecureNet Client", "Приложение свёрнуто в трей. Нажмите дважды по иконке для открытия.");
        }
        else
        {
            ExitApplication();
        }
        return new { ok = true };
    }

    private object HandleExitAction()
    {
        ExitApplication();
        return new { ok = true };
    }

    private async void HandleHotkeyToggleVpn()
    {
        if (_tunnel.Connected)
        {
            HandleDisconnect();
        }
        else if (_lastKnownServer != null)
        {
            await HandleConnectAsync(JsonSerializer.SerializeToElement(new { server = _lastKnownServer }));
        }
        else
        {
            PushEvent("toast", new { type = "info", message = "Войдите в аккаунт и выберите сервер для подключения" });
        }
    }

    private void HandleHotkeyToggleKillSwitch()
    {
        HandleWfpToggle(JsonSerializer.SerializeToElement(new { enabled = !_wfp.IsEnabled }));
        PushEvent("telemetry", _tunnel.GetSnapshot());
    }

    private void RestoreWindow()
    {
        Show();
        if (WindowState == FormWindowState.Minimized)
            WindowState = FormWindowState.Normal;
        Activate();
    }

    private void ExitApplication()
    {
        _exiting = true;
        _tunnel.Disconnect();
        _wfp.Dispose();
        _os.Dispose();
        Close();
    }

    private async Task RunCaptureSequenceAsync(string outPath)
    {
        try
        {
            await Task.Delay(2500);
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(outPath))!);
            using var fs = File.Create(outPath);
            await _webView.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, fs);
            await fs.FlushAsync();
        }
        catch { }
        finally
        {
            BeginInvoke(ExitApplication);
        }
    }

    private void Reply(string id, bool ok, object? data)
    {
        var json = JsonSerializer.Serialize(new { id, ok, data });
        _webView.CoreWebView2?.PostWebMessageAsJson(json);
    }

    private void PushEvent(string type, object data)
    {
        if (!_webReady || _webView.CoreWebView2 == null) return;
        var json = JsonSerializer.Serialize(new { type, data });
        _webView.CoreWebView2.PostWebMessageAsJson(json);
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == OsIntegration.WM_HOTKEY)
        {
            int hk = m.WParam.ToInt32();
            if (hk == OsIntegration.HOTKEY_TOGGLE_VPN) BeginInvoke(HandleHotkeyToggleVpn);
            else if (hk == OsIntegration.HOTKEY_TOGGLE_KILLSWITCH) BeginInvoke(HandleHotkeyToggleKillSwitch);
            return;
        }

        if (m.Msg == WM_NCHITTEST && WindowState == FormWindowState.Normal)
        {
            base.WndProc(ref m);
            if (m.Result == (IntPtr)1) // HTCLIENT
            {
                var pt = PointToClient(Cursor.Position);
                bool left = pt.X <= ResizeGrip;
                bool right = pt.X >= Width - ResizeGrip;
                bool top = pt.Y <= ResizeGrip;
                bool bottom = pt.Y >= Height - ResizeGrip;
                if (top && left) m.Result = (IntPtr)HTTOPLEFT;
                else if (top && right) m.Result = (IntPtr)HTTOPRIGHT;
                else if (bottom && left) m.Result = (IntPtr)HTBOTTOMLEFT;
                else if (bottom && right) m.Result = (IntPtr)HTBOTTOMRIGHT;
                else if (left) m.Result = (IntPtr)HTLEFT;
                else if (right) m.Result = (IntPtr)HTRIGHT;
                else if (top) m.Result = (IntPtr)HTTOP;
                else if (bottom) m.Result = (IntPtr)HTBOTTOM;
            }
            return;
        }

        base.WndProc(ref m);
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (!_exiting && e.CloseReason == CloseReason.UserClosing && _os.MinimizeToTray)
        {
            e.Cancel = true;
            Hide();
            return;
        }
        _tunnel.Dispose();
        _wfp.Dispose();
        _os.Dispose();
        _api.Dispose();
        base.OnFormClosing(e);
    }
}
