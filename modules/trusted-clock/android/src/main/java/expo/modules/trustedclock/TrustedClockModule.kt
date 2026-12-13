package expo.modules.trustedclock

import android.os.SystemClock
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TrustedClockModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TrustedClock")

    // Time since boot, including deep sleep. Not affected by changing the clock.
    Function("elapsedMs") {
      SystemClock.elapsedRealtime().toDouble()
    }

    // Goes up by one on every restart.
    Function("bootId") {
      val ctx = appContext.reactContext
      if (ctx == null) {
        ""
      } else {
        try {
          Settings.Global.getInt(ctx.contentResolver, Settings.Global.BOOT_COUNT).toString()
        } catch (e: Exception) {
          ""
        }
      }
    }
  }
}
