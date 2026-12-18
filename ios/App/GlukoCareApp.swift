// GlukoCare demo: native iOS app. A simulation on fictional data only, running entirely on the phone.
// It does not send anything (no SMS, push, calls or reports to emergency services), uses no GPS, keys or patient data,
// and never suggests a dose. Timings are demo parameters, not clinical rules.

import SwiftUI

@main
struct GlukoCareApp: App {
    @StateObject private var store = SimulationStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
                .environment(\.locale, Locale(identifier: "pl_PL"))
        }
    }
}
