package es.saasolution.mediaplayer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Starts the player after a reboot. Android 10+ restricts background activity launches on many devices; the reliable
 * kiosk setups are (a) set this app as the device's default Home app (it declares the HOME category) or
 * (b) provision it as a device-owner/lock-task app via your MDM. See ../README.md.
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            context.startActivity(Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }
}
