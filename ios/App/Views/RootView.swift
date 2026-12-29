import SwiftUI
import GlukoCareCore

/// Where the chosen role of this phone is kept (dziecko, rodzic, opiekun).
let roleStorageKey = "glukocare.rola"

/// One app, two family phones (2026-12-29): on the first start the app asks whose phone it is (child or parent) and then
/// shows only that phone. The simulation and the other phones of the show live in the demo panel, opened on request.
struct RootView: View {
    @EnvironmentObject private var store: SimulationStore
    @AppStorage(roleStorageKey) private var storedRole: String = ""
    @State private var demoOpen = false
    /// A phone of the show opened by the launch arguments (-tab B, D or razem), for the CI screenshots.
    @State private var showPhone: String? = nil

    var body: some View {
        Group {
            if let role = PhoneRole(rawValue: storedRole) {
                NavigationStack {
                    FamilyPhoneView(role: role)
                        .toolbar {
                            ToolbarItem(placement: .topBarTrailing) {
                                Button { demoOpen = true } label: { Label("Panel pokazu", systemImage: "slider.horizontal.3") }
                                    .accessibilityIdentifier("panelPokazu")
                            }
                        }
                        .navigationDestination(item: $showPhone) { tab in
                            if tab == "razem" { AllRolesView(openRole: { _ in }) }
                            else { RoleScreen(role: Role(rawValue: tab) ?? .caregiverB) }
                        }
                }
                .sheet(isPresented: $demoOpen) { DemoPanelView() }
            } else {
                RoleChooserView()
            }
        }
        .preferredColorScheme(.dark)
        .task { await applyLaunchArguments() }
    }

    /// Launch arguments for screenshots and the recorded tour (CI only, see .github/workflows/ios.yml):
    /// `-rola rodzic -scenario desk -offset 19` opens a fixed moment on the parent's phone; `-rola wybor` shows the first
    /// question; `-tab B` (or D, razem) opens that phone of the show; `-showcase YES` plays the desk scenario.
    private func applyLaunchArguments() async {
        let d = UserDefaults.standard
        if let r = d.string(forKey: "rola") { storedRole = r == "wybor" ? "" : r }
        if let name = d.string(forKey: "scenario"), let scenario = Scenario(rawValue: name) {
            store.start(scenario, offsetSeconds: d.double(forKey: "offset"))
        }
        if let t = d.string(forKey: "tab"), ["B", "D", "razem"].contains(t) { showPhone = t }
        guard d.bool(forKey: "showcase") else { return }
        store.start(.desk)
        // Seconds after the start and the role of this phone, following the scripted desk scenario.
        let tour: [(Double, String)] = [(0, "dziecko"), (7.2, "rodzic"), (12, "opiekun"), (20, "rodzic"), (26, "dziecko")]
        var elapsed = 0.0
        for (at, next) in tour {
            try? await Task.sleep(nanoseconds: UInt64(max(0, at - elapsed) * 1_000_000_000))
            elapsed = at
            withAnimation { storedRole = next }
        }
    }
}

extension Role {
    var symbol: String {
        switch self {
        case .patient: return "person.crop.circle"
        case .caregiverA: return "a.circle"
        case .caregiverB: return "b.circle"
        case .desk: return "headphones"
        }
    }
}

extension CaseState {
    /// Whether this person has a step to take now (only the next allowed one).
    func needsAttention(of role: Role) -> Bool {
        role != .patient && !CaseEngine.allowedActions(self, role: role).isEmpty
    }
}

extension RoleStatus.Tone {
    var color: Color {
        switch self {
        case .calm: return .teal
        case .attention: return .orange
        case .urgent: return .red
        case .open: return .purple
        case .closed: return .green
        case .stale: return .gray
        }
    }
    var symbol: String {
        switch self {
        case .calm: return "waveform.path.ecg"
        case .attention: return "clock.badge.exclamationmark"
        case .urgent: return "exclamationmark.triangle.fill"
        case .open: return "folder.badge.questionmark"
        case .closed: return "checkmark.seal"
        case .stale: return "antenna.radiowaves.left.and.right.slash"
        }
    }
}

/// Always visible: this is a simulation on fictional data.
struct FictionBanner: View {
    var body: some View {
        Label("Symulacja · dane fikcyjne · nic nie jest wysyłane", systemImage: "theatermasks")
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityLabel("Symulacja na danych fikcyjnych. Aplikacja niczego nie wysyła.")
    }
}
