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
