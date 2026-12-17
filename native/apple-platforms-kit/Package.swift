// swift-tools-version:5.9
// EngineWare Apple platforms kit: the watch core as a package so `swift test` runs on the mac runner.
// The watch app target compiles the same files directly (setup/watch_setup.rb), no package dependency.
import PackageDescription

let package = Package(
    name: "EWAppleKit",
    platforms: [.macOS(.v13), .iOS(.v15), .watchOS(.v10)],
    products: [.library(name: "EWWatchCore", targets: ["EWWatchCore"])],
    targets: [
        .target(name: "EWWatchCore", path: "Sources/EWWatchCore"),
        .testTarget(name: "EWWatchCoreTests", dependencies: ["EWWatchCore"], path: "Tests/EWWatchCoreTests"),
    ]
)
