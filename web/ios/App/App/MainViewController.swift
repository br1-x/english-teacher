import UIKit
import Capacitor

// The storyboard's root controller. Local (non-npm) Capacitor plugins must be
// registered on the bridge here, because the bridge is created after launch.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SelfSpeechPlugin())
    }
}
