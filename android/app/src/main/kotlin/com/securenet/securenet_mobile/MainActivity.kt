package com.securenet.securenet_mobile

import android.app.Activity
import android.content.Intent
import android.net.TrafficStats
import android.net.VpnService
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.net.InetSocketAddress
import java.net.Socket

class MainActivity : FlutterActivity() {
    companion object {
        private const val CHANNEL = "securenet.vpn/tunnel"
        private const val REQ_VPN_PERMISSION = 7001
    }

    private lateinit var dbHelper: OfflineDbHelper
    private var methodChannel: MethodChannel? = null
    private var pendingStartArgs: Map<String, Any?>? = null
    private var pendingStartResult: MethodChannel.Result? = null
    private var sessionStartRxBytes: Long = 0L
    private var sessionStartTxBytes: Long = 0L

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        dbHelper = OfflineDbHelper(this)

        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, CHANNEL)
        methodChannel = channel

        VpnStateStore.onStateChangedListener = {
            runOnUiThread {
                methodChannel?.invokeMethod("onStateChanged", buildSnapshot())
            }
        }

        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "startVpn" -> {
                    @Suppress("UNCHECKED_CAST")
                    val args = (call.arguments as? Map<String, Any?>) ?: emptyMap()
                    handleStartVpn(args, result)
                }
                "stopVpn" -> {
                    val stopIntent = Intent(this, SecureNetVpnService::class.java).apply {
                        action = SecureNetVpnService.ACTION_STOP
                    }
                    startService(stopIntent)
                    VpnStateStore.setConnected(this, connected = false)
                    result.success(buildSnapshot())
                }
                "setKillSwitch" -> {
                    val enabled = call.argument<Boolean>("enabled") ?: true
                    VpnStateStore.setKillSwitch(this, enabled)
                    result.success(buildSnapshot())
                }
                "setAutoWifi" -> {
                    val enabled = call.argument<Boolean>("enabled") ?: true
                    VpnStateStore.setAutoWifi(this, enabled)
                    result.success(buildSnapshot())
                }
                "getVpnState" -> {
                    result.success(buildSnapshot())
                }
                "saveCachedServers" -> {
                    val json = call.argument<String>("json") ?: "[]"
                    dbHelper.saveServersJson(json)
                    result.success(true)
                }
                "getCachedServers" -> {
                    result.success(dbHelper.loadServersJson())
                }
                "probePing" -> {
                    val host = call.argument<String>("host") ?: "127.0.0.1"
                    val port = call.argument<Int>("port") ?: 443
                    Thread {
                        val ms = measureTcpPing(host, port)
                        runOnUiThread { result.success(ms) }
                    }.start()
                }
                else -> result.notImplemented()
            }
        }
    }

    private fun handleStartVpn(args: Map<String, Any?>, result: MethodChannel.Result) {
        val prep = VpnService.prepare(this)
        if (prep != null) {
            pendingStartArgs = args
            pendingStartResult = result
            startActivityForResult(prep, REQ_VPN_PERMISSION)
            return
        }
        launchVpnService(args)
        result.success(buildSnapshot())
    }

    private fun launchVpnService(args: Map<String, Any?>) {
        sessionStartRxBytes = TrafficStats.getTotalRxBytes().coerceAtLeast(0L)
        sessionStartTxBytes = TrafficStats.getTotalTxBytes().coerceAtLeast(0L)

        val serverName = args["serverName"] as? String ?: VpnStateStore.getServerName(this)
        val serverCity = args["serverCity"] as? String ?: VpnStateStore.getServerCity(this)
        val serverCountry = args["serverCountry"] as? String ?: VpnStateStore.getServerCountry(this)
        val serverIp = args["serverIp"] as? String ?: VpnStateStore.getServerIp(this)
        val pingMs = (args["pingMs"] as? Number)?.toInt() ?: VpnStateStore.getPingMs(this)
        val protocol = args["protocol"] as? String ?: "Custom UDP"

        VpnStateStore.setConnected(
            this,
            connected = true,
            serverName = serverName,
            serverCity = serverCity,
            serverCountry = serverCountry,
            serverIp = serverIp,
            pingMs = pingMs,
            protocol = protocol
        )

        val svcIntent = Intent(this, SecureNetVpnService::class.java).apply {
            action = SecureNetVpnService.ACTION_START
            putExtra("serverName", serverName)
            putExtra("serverCity", serverCity)
            putExtra("serverCountry", serverCountry)
            putExtra("serverIp", serverIp)
            putExtra("pingMs", pingMs)
            putExtra("protocol", protocol)
        }
        startForegroundService(svcIntent)
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_VPN_PERMISSION) {
            val res = pendingStartResult
            val args = pendingStartArgs
            pendingStartResult = null
            pendingStartArgs = null
            if (resultCode == Activity.RESULT_OK && args != null) {
                launchVpnService(args)
                res?.success(buildSnapshot())
            } else {
                res?.success(buildSnapshot())
            }
        }
    }

    private fun buildSnapshot(): Map<String, Any?> {
        val base = VpnStateStore.snapshotMap(this).toMutableMap()
        val connected = VpnStateStore.isConnected(this)
        val rxNow = TrafficStats.getTotalRxBytes().coerceAtLeast(0L)
        val txNow = TrafficStats.getTotalTxBytes().coerceAtLeast(0L)
        base["rxBytes"] = if (connected) (rxNow - sessionStartRxBytes).coerceAtLeast(0L) else 0L
        base["txBytes"] = if (connected) (txNow - sessionStartTxBytes).coerceAtLeast(0L) else 0L
        return base
    }

    private fun measureTcpPing(host: String, port: Int): Int {
        val t0 = System.currentTimeMillis()
        return try {
            Socket().use { sock ->
                sock.connect(InetSocketAddress(host, port), 800)
            }
            (System.currentTimeMillis() - t0).coerceAtLeast(1L).toInt()
        } catch (_: Exception) {
            -1
        }
    }

    override fun onDestroy() {
        VpnStateStore.onStateChangedListener = null
        super.onDestroy()
    }
}
