import ExpoModulesCore
import Darwin

public class TrustedClockModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TrustedClock")

    // CLOCK_MONOTONIC on Apple platforms keeps counting while asleep and ignores clock changes.
    Function("elapsedMs") { () -> Double in
      return Double(clock_gettime_nsec_np(CLOCK_MONOTONIC)) / 1_000_000
    }

    // A new id after every restart.
    Function("bootId") { () -> String in
      var size = 0
      guard sysctlbyname("kern.bootsessionuuid", nil, &size, nil, 0) == 0, size > 0 else { return "" }
      var buf = [CChar](repeating: 0, count: size)
      guard sysctlbyname("kern.bootsessionuuid", &buf, &size, nil, 0) == 0 else { return "" }
      return String(cString: buf)
    }
  }
}
