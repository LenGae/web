package com.securenet.securenet_mobile

import android.content.Context
import android.content.SharedPreferences

object VpnStateStore {
    private const val PREFS_NAME = "securenet_vpn_state"
    private const val KEY_CONNECTED = "connected"
    private const val KEY_SERVER_NAME = "server_name"
    private const val KEY_SERVER_CITY = "server_city"
    private const val KEY_SERVER_COUNTRY = "server_country"
    private const val KEY_SERVER_IP = "server_ip"
    private const val KEY_PING_MS = "ping_ms"
    private const val KEY_PROTOCOL = "protocol"
    private const val KEY_KILL_SWITCH = "kill_switch"
    private const val KEY_AUTO_WIFI = "auto_wifi"
    private const val KEY_STARTED_AT = "started_at_ms"

    @Volatile
    var onStateChangedListener: (() -> Unit)? = null

    private fun prefs(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun setConnected(
        context: Context,
        connected: Boolean,
        serverName: String? = null,
        serverCity: String? = null,
        serverCountry: String? = null,
        serverIp: String? = null,
        pingMs: Int? = null,
        protocol: String? = null
    ) {
        val p = prefs(context)
        val ed = p.edit()
        ed.putBoolean(KEY_CONNECTED, connected)
        if (connected) {
            ed.putLong(KEY_STARTED_AT, System.currentTimeMillis())
        } else {
            ed.putLong(KEY_STARTED_AT, 0L)
        }
        serverName?.let { ed.putString(KEY_SERVER_NAME, it) }
        serverCity?.let { ed.putString(KEY_SERVER_CITY, it) }
        serverCountry?.let { ed.putString(KEY_SERVER_COUNTRY, it) }
        serverIp?.let { ed.putString(KEY_SERVER_IP, it) }
        pingMs?.let { ed.putInt(KEY_PING_MS, it) }
        protocol?.let { ed.putString(KEY_PROTOCOL, it) }
        ed.apply()
        onStateChangedListener?.invoke()
    }

    fun setKillSwitch(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_KILL_SWITCH, enabled).apply()
        onStateChangedListener?.invoke()
    }

    fun setAutoWifi(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_AUTO_WIFI, enabled).apply()
        onStateChangedListener?.invoke()
    }

    fun isConnected(context: Context): Boolean = prefs(context).getBoolean(KEY_CONNECTED, false)
    fun isKillSwitch(context: Context): Boolean = prefs(context).getBoolean(KEY_KILL_SWITCH, true)
    fun isAutoWifi(context: Context): Boolean = prefs(context).getBoolean(KEY_AUTO_WIFI, true)
    fun getServerName(context: Context): String = prefs(context).getString(KEY_SERVER_NAME, "DE-Frankfurt-04") ?: "DE-Frankfurt-04"
    fun getServerCity(context: Context): String = prefs(context).getString(KEY_SERVER_CITY, "Франкфурт #04") ?: "Франкфурт #04"
    fun getServerCountry(context: Context): String = prefs(context).getString(KEY_SERVER_COUNTRY, "DE") ?: "DE"
    fun getServerIp(context: Context): String = prefs(context).getString(KEY_SERVER_IP, "185.143.220.14") ?: "185.143.220.14"
    fun getPingMs(context: Context): Int = prefs(context).getInt(KEY_PING_MS, 24)
    fun getProtocol(context: Context): String = prefs(context).getString(KEY_PROTOCOL, "Custom UDP") ?: "Custom UDP"

    fun getElapsedSeconds(context: Context): Int {
        if (!isConnected(context)) return 0
        val started = prefs(context).getLong(KEY_STARTED_AT, 0L)
        if (started <= 0L) return 0
        return ((System.currentTimeMillis() - started) / 1000L).coerceAtLeast(0L).toInt()
    }

    fun snapshotMap(context: Context): Map<String, Any?> = mapOf(
        "connected" to isConnected(context),
        "killSwitch" to isKillSwitch(context),
        "autoWifi" to isAutoWifi(context),
        "serverName" to getServerName(context),
        "serverCity" to getServerCity(context),
        "serverCountry" to getServerCountry(context),
        "serverIp" to getServerIp(context),
        "pingMs" to getPingMs(context),
        "protocol" to getProtocol(context),
        "elapsedSeconds" to getElapsedSeconds(context)
    )
}
