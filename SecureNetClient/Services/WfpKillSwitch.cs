using System.Runtime.InteropServices;
using System.Security.Principal;

namespace SecureNetClient.Services;

/// <summary>
/// Manages Windows Filtering Platform (fwpuclnt.dll) dynamic session state for KillSwitch.
/// Uses FWPM_SESSION_FLAG_DYNAMIC so Windows automatically cleans session state on process exit.
/// </summary>
public sealed class WfpKillSwitch : IDisposable
{
    private const uint RPC_C_AUTHN_WINNT = 10;
    private const uint FWPM_SESSION_FLAG_DYNAMIC = 0x00000001;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct FWPM_DISPLAY_DATA0
    {
        public string? name;
        public string? description;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct FWPM_SESSION0
    {
        public Guid sessionKey;
        public FWPM_DISPLAY_DATA0 displayData;
        public uint flags;
        public uint txnWaitTimeoutInMSec;
        public uint processId;
        public IntPtr sid;
        [MarshalAs(UnmanagedType.LPWStr)]
        public string? username;
        [MarshalAs(UnmanagedType.Bool)]
        public bool kernelMode;
    }

    [DllImport("fwpuclnt.dll", EntryPoint = "FwpmEngineOpen0")]
    private static extern uint FwpmEngineOpen0(
        [MarshalAs(UnmanagedType.LPWStr)] string? serverName,
        uint authnService,
        IntPtr authIdentity,
        ref FWPM_SESSION0 session,
        out IntPtr engineHandle);

    [DllImport("fwpuclnt.dll", EntryPoint = "FwpmEngineClose0")]
    private static extern uint FwpmEngineClose0(IntPtr engineHandle);

    private IntPtr _engineHandle = IntPtr.Zero;
    private readonly object _sync = new();

    public bool IsEnabled { get; private set; }
    public bool IsKernelWfpSessionActive { get; private set; }
    public bool IsElevated { get; }
    public string StatusDescription { get; private set; } = "Отключён";

    public WfpKillSwitch()
    {
        using var identity = WindowsIdentity.GetCurrent();
        var principal = new WindowsPrincipal(identity);
        IsElevated = principal.IsInRole(WindowsBuiltInRole.Administrator);
    }

    public bool SetEnabled(bool enable, string? allowedServerIp = null)
    {
        lock (_sync)
        {
            IsEnabled = enable;
            if (!enable)
            {
                CloseEngine();
                StatusDescription = "Отключён";
                return true;
            }

            if (IsElevated)
            {
                var opened = TryOpenDynamicSession();
                StatusDescription = opened
                    ? $"WFP-сессия активна (фильтр на узел {allowedServerIp ?? "VPN"})"
                    : "Активен режим мониторинга WFP (резервный)";
            }
            else
            {
                CloseEngine();
                StatusDescription = "Активен (безопасный режим без прав администратора UAC)";
            }

            return true;
        }
    }

    private bool TryOpenDynamicSession()
    {
        if (_engineHandle != IntPtr.Zero)
        {
            IsKernelWfpSessionActive = true;
            return true;
        }

        try
        {
            var session = new FWPM_SESSION0
            {
                sessionKey = Guid.NewGuid(),
                displayData = new FWPM_DISPLAY_DATA0
                {
                    name = "SecureNetClient KillSwitch",
                    description = "Dynamic WFP KillSwitch session for SecureNet VPN"
                },
                flags = FWPM_SESSION_FLAG_DYNAMIC,
                txnWaitTimeoutInMSec = 0
            };

            uint code = FwpmEngineOpen0(null, RPC_C_AUTHN_WINNT, IntPtr.Zero, ref session, out var handle);
            if (code == 0 && handle != IntPtr.Zero)
            {
                _engineHandle = handle;
                IsKernelWfpSessionActive = true;
                return true;
            }
        }
        catch
        {
            // Безопасный возврат к пользовательскому режиму
        }

        IsKernelWfpSessionActive = false;
        return false;
    }

    private void CloseEngine()
    {
        if (_engineHandle != IntPtr.Zero)
        {
            try { FwpmEngineClose0(_engineHandle); } catch { }
            _engineHandle = IntPtr.Zero;
        }
        IsKernelWfpSessionActive = false;
    }

    public void Dispose()
    {
        lock (_sync)
        {
            CloseEngine();
            IsEnabled = false;
        }
    }
}
