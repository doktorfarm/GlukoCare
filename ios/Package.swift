// swift-tools-version:5.9
// GlukoCareCore: the case logic of the GlukoCare demo, ported from worker/index.js, lib/safety-loop.mjs and
// lib/case-report.mjs so the native app runs the same simulation on the device. Fictional data only.
import PackageDescription

let package = Package(
    name: "GlukoCareCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "GlukoCareCore", targets: ["GlukoCareCore"])
    ],
    targets: [
        .target(name: "GlukoCareCore"),
        .testTarget(name: "GlukoCareCoreTests", dependencies: ["GlukoCareCore"])
    ]
)
