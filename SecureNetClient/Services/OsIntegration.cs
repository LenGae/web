using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using Microsoft.Win32;

namespace SecureNetClient.Services;

/// <summary>
/// Manages Windows System Tray icon, notifications, global Ctrl+Shift+C / K hotkeys, and HKCU Run autostart.
/// </summary>
public sealed class OsIntegration : IDisposable
{
    public const int WM_HOTKEY = 0x0312;
    public const int HOTKEY_TOGGLE_VPN = 0xA101;
    public const int HOTKEY_TOGGLE_KILLSWITCH = 0xA102;

    private const uint MOD_CONTROL = 0x0002;
    private const uint MOD_SHIFT = 0x0004;
    private const uint MOD_NOREPEAT = 0x4000;
    private const string RunSubKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string AppRegName = "SecureNetClient";

    [DllImport("user32.dll")]
    private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [DllImport("user32.dll")]
    private static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    private readonly IntPtr _hwnd;
    private readonly NotifyIcon _tray;
    private readonly Icon _iconConnected;
    private readonly Icon _iconDisconnected;
    private readonly ToolStripMenuItem _toggleVpnItem;
    private readonly ToolStripMenuItem _toggleKillItem;
    private readonly bool _readOnlyAutostart;

    public bool MinimizeToTray { get; set; } = true;

    public event Action? ShowWindowRequested;
    public event Action? ToggleVpnRequested;
    public event Action? ToggleKillSwitchRequested;
    public event Action? ExitRequested;

    public OsIntegration(IntPtr hwnd, bool readOnlyAutostart = false)
    {
        _hwnd = hwnd;
        _readOnlyAutostart = readOnlyAutostart;

        _iconConnected = BuildTrayIcon(Color.FromArgb(0, 230, 118));
        _iconDisconnected = BuildTrayIcon(Color.FromArgb(100, 116, 139));

        var menu = new ContextMenuStrip();
        var openItem = new ToolStripMenuItem("Открыть SecureNet Client");
        openItem.Click += (_, _) => ShowWindowRequested?.Invoke();

        _toggleVpnItem = new ToolStripMenuItem("Подключить VPN (Ctrl+Shift+C)");
        _toggleVpnItem.Click += (_, _) => ToggleVpnRequested?.Invoke();

        _toggleKillItem = new ToolStripMenuItem("KillSwitch WFP (Ctrl+Shift+K)");
        _toggleKillItem.Click += (_, _) => ToggleKillSwitchRequested?.Invoke();

        var exitItem = new ToolStripMenuItem("Выход");
        exitItem.Click += (_, _) => ExitRequested?.Invoke();

        menu.Items.AddRange(new ToolStripItem[]
        {
            openItem,
            new ToolStripSeparator(),
            _toggleVpnItem,
            _toggleKillItem,
            new ToolStripSeparator(),
            exitItem
        });

        _tray = new NotifyIcon
        {
            Icon = _iconDisconnected,
            Text = "SecureNet Client: Отключено",
            Visible = true,
            ContextMenuStrip = menu
        };
        _tray.DoubleClick += (_, _) => ShowWindowRequested?.Invoke();

        // Регистрация глобальных горячих клавиш Windows: Ctrl+Shift+C и Ctrl+Shift+K
        RegisterHotKey(_hwnd, HOTKEY_TOGGLE_VPN, MOD_CONTROL | MOD_SHIFT | MOD_NOREPEAT, (uint)Keys.C);
        RegisterHotKey(_hwnd, HOTKEY_TOGGLE_KILLSWITCH, MOD_CONTROL | MOD_SHIFT | MOD_NOREPEAT, (uint)Keys.K);
    }

    public void UpdateTrayState(bool connected, string? serverLabel, bool killSwitch)
    {
        _tray.Icon = connected ? _iconConnected : _iconDisconnected;
        var summary = connected
            ? $"SecureNet: Защищено ({serverLabel ?? "Custom UDP"})"
            : "SecureNet Client: Отключено";
        _tray.Text = summary.Length > 63 ? summary[..63] : summary;

        _toggleVpnItem.Text = connected
            ? "Отключить VPN (Ctrl+Shift+C)"
            : "Подключить VPN (Ctrl+Shift+C)";
        _toggleKillItem.Checked = killSwitch;
    }

    public void Notify(string title, string text, ToolTipIcon icon = ToolTipIcon.Info)
    {
        try
        {
            _tray.ShowBalloonTip(2500, title, text, icon);
        }
        catch
        {
            // Игнорируем в headless/RDP окружениях без уведомлений
        }
    }

    public bool GetAutostartEnabled()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(RunSubKey, false);
            return key?.GetValue(AppRegName) != null;
        }
        catch
        {
            return false;
        }
    }

    public bool SetAutostartEnabled(bool enabled)
    {
        if (_readOnlyAutostart) return enabled;
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(RunSubKey, true);
            if (key == null) return false;
            if (enabled)
            {
                var exe = Application.ExecutablePath;
                key.SetValue(AppRegName, $"\"{exe}\" --minimized");
            }
            else
            {
                key.DeleteValue(AppRegName, false);
            }
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static Icon BuildTrayIcon(Color accentColor)
    {
        using var bmp = new Bitmap(32, 32);
        using var g = Graphics.FromImage(bmp);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.Clear(Color.Transparent);

        using var bgBrush = new SolidBrush(Color.FromArgb(15, 23, 34));
        g.FillEllipse(bgBrush, 1, 1, 30, 30);

        using var ringPen = new Pen(accentColor, 3f);
        g.DrawEllipse(ringPen, 3, 3, 26, 26);

        using var coreBrush = new SolidBrush(accentColor);
        g.FillEllipse(coreBrush, 10, 10, 12, 12);

        return Icon.FromHandle(bmp.GetHicon());
    }

    public void Dispose()
    {
        try { UnregisterHotKey(_hwnd, HOTKEY_TOGGLE_VPN); } catch { }
        try { UnregisterHotKey(_hwnd, HOTKEY_TOGGLE_KILLSWITCH); } catch { }
        _tray.Visible = false;
        _tray.Dispose();
        _iconConnected.Dispose();
        _iconDisconnected.Dispose();
    }
}
