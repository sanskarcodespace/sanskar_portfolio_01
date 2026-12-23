// Installed once, locally, outside the served project. macOS owns the password prompt.
import Foundation
import LocalAuthentication
import AppKit

let auth = LAContext()
auth.touchIDAuthenticationAllowableReuseDuration = 0
var reason: NSError?
guard auth.canEvaluatePolicy(.deviceOwnerAuthentication, error: &reason) else { exit(2) }
let args = CommandLine.arguments
if args.count == 2 && args[1] == "--check" { exit(0) }
guard args.count == 3, ["setup","recover"].contains(args[1]),
      args[2].range(of: "^[0-9]{4}$",options: .regularExpression) != nil else {exit(3)}
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let purpose = args[1] == "setup" ? "set up" : "reset"
let message = "Approve only if you asked to \(purpose) your personal portfolio password and your browser shows \(args[2])."
DispatchQueue.main.async {
  app.activate(ignoringOtherApps:true)
  auth.evaluatePolicy(.deviceOwnerAuthentication, localizedReason:message) { ok,_ in
    exit(ok ? 0 : 1)
  }
}
app.run()
exit(1)
