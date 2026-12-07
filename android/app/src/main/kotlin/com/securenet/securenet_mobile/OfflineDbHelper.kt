package com.securenet.securenet_mobile

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

/**
 * Local Android SQLite cache for VPN servers so Mobile works offline (TC-MOB-03).
 */
class OfflineDbHelper(context: Context) : SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {
    companion object {
        private const val DB_NAME = "securenet_mobile.db"
        private const val DB_VERSION = 1
        private const val TABLE_CACHE = "cached_servers"
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS $TABLE_CACHE (
                id INTEGER PRIMARY KEY,
                payload_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        db.execSQL("DROP TABLE IF EXISTS $TABLE_CACHE")
        onCreate(db)
    }

    fun saveServersJson(jsonArray: String) {
        val db = writableDatabase
        val values = ContentValues().apply {
            put("id", 1)
            put("payload_json", jsonArray)
            put("updated_at", System.currentTimeMillis())
        }
        db.insertWithOnConflict(TABLE_CACHE, null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun loadServersJson(): String? {
        val db = readableDatabase
        db.rawQuery("SELECT payload_json FROM $TABLE_CACHE WHERE id = 1", null).use { cursor ->
            if (cursor.moveToFirst()) {
                return cursor.getString(0)
            }
        }
        return null
    }
}
