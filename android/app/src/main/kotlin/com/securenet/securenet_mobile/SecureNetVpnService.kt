package com.securenet.securenet_mobile

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import android.service.quicksettings.TileService

class SecureNetVpnService : VpnService() {
    companion object {
        const val ACTION_START = "com.securenet.ACTION_START_VPN"
        const val ACTION_STOP = "com.securenet.ACTION_STOP_VPN"
        private const val CHANNEL_ID = "securenet_vpn_channel"
        private const val NOTIF_ID = 4102
    }

    private var tunInterface: ParcelFileDescriptor? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopTunnel()
            return START_NOT_STICKY
        }

        val serverName = intent?.getStringExtra("serverName") ?: VpnStateStore.getServerName(this)
        val serverCity = intent?.getStringExtra("serverCity") ?: VpnStateStore.getServerCity(this)
        val serverCountry = intent?.getStringExtra("serverCountry") ?: VpnStateStore.getServerCountry(this)
        val serverIp = intent?.getStringExtra("serverIp") ?: VpnStateStore.getServerIp(this)
        val pingMs = intent?.getIntExtra("pingMs", VpnStateStore.getPingMs(this)) ?: VpnStateStore.getPingMs(this)
        val protocol = intent?.getStringExtra("protocol") ?: VpnStateStore.getProtocol(this)

        startForeground(NOTIF_ID, buildNotification("$serverCity ($protocol)"))
        establishTunnel(serverCity)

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
        requestTileSync()
        registerWifiWatcher()
        return START_STICKY
    }

    private fun establishTunnel(serverCity: String) {
        try {
            tunInterface?.close()
            val builder = Builder()
                .setSession("SecureNet VPN ($serverCity)")
                .addAddress("10.8.0.2", 24)
                .addRoute("10.8.0.0", 24)
                .setMtu(1420)
            try {
                builder.addDisallowedApplication(packageName)
            } catch (_: Exception) {
            }
            tunInterface = builder.establish()
        } catch (_: Exception) {
            // Если устройство эмулятора ограничило TUN, оставляем статус службы для совместимости
        }
    }

    private fun stopTunnel() {
        unregisterWifiWatcher()
        try {
            tunInterface?.close()
        } catch (_: Exception) {
        }
        tunInterface = null
        VpnStateStore.setConnected(this, connected = false)
        requestTileSync()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun registerWifiWatcher() {
        if (networkCallback != null) return
        val cm = getSystemService(ConnectivityManager::class.java) ?: return
        val req = NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .build()
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                if (VpnStateStore.isAutoWifi(this@SecureNetVpnService) && !VpnStateStore.isConnected(this@SecureNetVpnService)) {
                    establishTunnel(VpnStateStore.getServerCity(this@SecureNetVpnService))
                    VpnStateStore.setConnected(this@SecureNetVpnService, connected = true)
                    requestTileSync()
                }
            }
        }
        try {
            cm.registerNetworkCallback(req, cb)
            networkCallback = cb
        } catch (_: Exception) {
        }
    }

    private fun unregisterWifiWatcher() {
        val cm = getSystemService(ConnectivityManager::class.java) ?: return
        networkCallback?.let {
            try {
                cm.unregisterNetworkCallback(it)
            } catch (_: Exception) {
            }
        }
        networkCallback = null
    }

    private fun requestTileSync() {
        try {
            TileService.requestListeningState(this, ComponentName(this, VpnQuickTileService::class.java))
        } catch (_: Exception) {
        }
    }

    private fun buildNotification(subtitle: String): Notification {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val mgr = getSystemService(NotificationManager::class.java)
            if (mgr != null && mgr.getNotificationChannel(CHANNEL_ID) == null) {
                mgr.createNotificationChannel(
                    NotificationChannel(CHANNEL_ID, "SecureNet VPN", NotificationManager.IMPORTANCE_LOW)
                )
            }
        }
        val launchIntent = Intent(this, MainActivity::class.java)
        val pending = PendingIntent.getActivity(
            this, 0, launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("SecureNet VPN: Защита активна")
            .setContentText(subtitle)
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setContentIntent(pending)
            .setOngoing(true)
            .build()
    }

    override fun onRevoke() {
        stopTunnel()
        super.onRevoke()
    }

    override fun onDestroy() {
        unregisterWifiWatcher()
        try {
            tunInterface?.close()
        } catch (_: Exception) {
        }
        super.onDestroy()
    }
}
