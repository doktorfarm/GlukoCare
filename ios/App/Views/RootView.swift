import SwiftUI
import GlukoCareCore

/// One tab per person, as on four phones, plus all of them on one screen.
struct RootView: View {
    @EnvironmentObject private var store: SimulationStore
    @State private var tab: String = Role.patient.rawValue

    var body: some View {
        TabView(selection: $tab) {
            ForEach(Role.allCases) { role in
                NavigationStack { RoleScreen(role: role) }
                    .tabItem { Label(role.name, systemImage: role.symbol) }
                    .badge(store.view(for: role).state.needsAttention(of: role) ? 1 : 0)
                    .tag(role.rawValue)
            }
            NavigationStack { AllRolesView(openRole: { tab = $0.rawValue }) }
                .tabItem { Label("Razem", systemImage: "square.grid.2x2") }
                .tag("razem")
        }
        .task { await applyLaunchArguments() }
    }

    /// Launch arguments for screenshots and the recorded tour (CI only, see .github/workflows/ios.yml):
    /// `-scenario desk -offset 19 -tab D` opens a fixed moment; `-showcase YES` plays the desk scenario across the tabs.
    private func applyLaunchArguments() async {
        let d = UserDefaults.standard
        if let name = d.string(forKey: "scenario"), let scenario = Scenario(rawValue: name) {
            store.start(scenario, offsetSeconds: d.double(forKey: "offset"))
        }
        if let t = d.string(forKey: "tab") { tab = t }
        guard d.bool(forKey: "showcase") else { return }
        store.start(.desk)
        // Seconds after the start and the tab to show, following the scripted desk scenario.
        let tour: [(Double, String)] = [(0, "P"), (7.2, "A"), (12, "B"), (16.6, "D"), (25.5, "razem"), (29, "P")]
        var elapsed = 0.0
        for (at, next) in tour {
            try? await Task.sleep(nanoseconds: UInt64(max(0, at - elapsed) * 1_000_000_000))
            elapsed = at
            withAnimation { tab = next }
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
