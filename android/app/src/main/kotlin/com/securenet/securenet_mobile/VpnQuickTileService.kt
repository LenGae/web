package com.securenet.securenet_mobile

import android.content.Intent
import android.net.VpnService
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * Android Quick Settings Tile (шторка быстрых настроек): переключает VPN в 1 клик.
 */
class VpnQuickTileService : TileService() {
    override fun onStartListening() {
        super.onStartListening()
        syncTileUi()
    }

    override fun onClick() {
        super.onClick()
        val connected = VpnStateStore.isConnected(this)
        if (connected) {
            val stopIntent = Intent(this, SecureNetVpnService::class.java).apply {
                action = SecureNetVpnService.ACTION_STOP
            }
            startService(stopIntent)
            VpnStateStore.setConnected(this, connected = false)
            syncTileUi()
            return
        }

        val prep = VpnService.prepare(this)
        if (prep != null) {
            // Если разрешение VPN ещё не выдано — открываем приложение для системного диалога
            val appIntent = Intent(this, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startActivityAndCollapse(
                    android.app.PendingIntent.getActivity(
                        this, 0, appIntent,
                        android.app.PendingIntent.FLAG_IMMUTABLE
                    )
                )
            } else {
                @Suppress("DEPRECATION")
                startActivityAndCollapse(appIntent)
            }
            return
        }

        val startIntent = Intent(this, SecureNetVpnService::class.java).apply {
            action = SecureNetVpnService.ACTION_START
        }
        startForegroundService(startIntent)
        VpnStateStore.setConnected(this, connected = true)
        syncTileUi()
    }

    private fun syncTileUi() {
        val tile = qsTile ?: return
        val active = VpnStateStore.isConnected(this)
        tile.state = if (active) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.label = "SecureNet"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = if (active) VpnStateStore.getServerCity(this) else "Отключено"
        }
        tile.updateTile()
    }
}
