using System.Text.Json;
using SecureNetClient.Services;
using Xunit;

namespace SecureNetClient.Tests;

public class DesktopTests
{
    [Fact(DisplayName = "DT-UT-01: WfpKillSwitch toggles cleanly and resets on Dispose")]
    public void WfpKillSwitch_Lifecycle()
    {
        using var wfp = new WfpKillSwitch();
        Assert.False(wfp.IsEnabled);

        Assert.True(wfp.SetEnabled(true, "194.87.105.77"));
        Assert.True(wfp.IsEnabled);
        Assert.False(string.IsNullOrWhiteSpace(wfp.StatusDescription));

        Assert.True(wfp.SetEnabled(false));
        Assert.False(wfp.IsEnabled);
        Assert.Equal("Отключён", wfp.StatusDescription);
    }

    [Fact(DisplayName = "DT-UT-02: TunnelService connects to Custom UDP server and disconnects cleanly")]
    public async Task TunnelService_ConnectAndDisconnect()
    {
        using var wfp = new WfpKillSwitch();
        using var tunnel = new TunnelService(wfp);
        var srv = new VpnServerDto(
            3, "FI-Helsinki-02", "FI", "Хельсинки",
            "127.0.0.1", 443, "Custom UDP + VLESS", 19, 18, 1, 1, true
        );

        Assert.False(tunnel.Connected);
        Assert.Equal("—", tunnel.VirtualIp);

        var ok = await tunnel.ConnectAsync(srv);
        Assert.True(ok);
        Assert.True(tunnel.Connected);
        Assert.Equal("10.8.0.2", tunnel.VirtualIp);
        Assert.Equal("Custom UDP", tunnel.ProtocolMode);

        var ping = await tunnel.ProbePingAsync(srv);
        Assert.True(ping >= 1);

        tunnel.Disconnect();
        Assert.False(tunnel.Connected);
        Assert.Equal("—", tunnel.VirtualIp);
    }

    [Fact(DisplayName = "DT-UT-03: ApiBridge handles offline API with graceful 503 JSON error")]
    public async Task ApiBridge_HandlesUnreachableServerGracefully()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), "SecureNetTest_" + Guid.NewGuid().ToString("N"));
        try
        {
            using var api = new ApiBridge("http://127.0.0.1:49999", tempDir);
            var res = await api.RequestAsync("GET", "/user");
            Assert.False(res.Ok);
            Assert.Equal(503, res.Status);
            Assert.True(res.Data.TryGetProperty("message", out var msgProp));
            Assert.Contains("недоступен", msgProp.GetString() ?? "");

            api.ClearSession();
        }
        finally
        {
            if (Directory.Exists(tempDir))
                Directory.Delete(tempDir, true);
        }
    }
}
