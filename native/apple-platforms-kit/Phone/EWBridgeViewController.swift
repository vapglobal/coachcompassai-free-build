// EngineWare Apple platforms kit - registers the kit's local Capacitor plugins. setup/watch_setup.rb points the
// regenerated Main.storyboard at this class (customModule App). Vendored copy; never edit.
import Capacitor
import UIKit

class EWBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(EWWatchPlugin())
    }
}
