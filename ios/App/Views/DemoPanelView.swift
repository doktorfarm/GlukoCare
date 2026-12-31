import SwiftUI
import GlukoCareCore

/// The demo panel, opened on request from the toolbar: the simulation controls, the role of this phone, and the other
/// phones of the show (carer B, the demo desk, all together). None of this is on the family screens.
struct DemoPanelView: View {
    @EnvironmentObject private var store: SimulationStore
    @AppStorage(roleStorageKey) private var storedRole: String = ""
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section("Symulacja") {
                    Button { store.start(.manual); dismiss() } label: { Label("Uruchom symulację (tryb ręczny)", systemImage: "play.fill") }
                    ForEach(Scenario.allCases.filter { $0 != .manual }) { scenario in
                        Button(scenario.name) { store.start(scenario); dismiss() }
                    }
                    if store.serverState.phase != .idle {
                        let actions = CaseEngine.allowedActions(store.serverState, role: .patient)
                        if actions.contains(.sensorLoss) {
                            Button("Symuluj utratę sensora") { store.perform(.sensorLoss, as: .patient) }
                        }
                    }
                }
                Section("Ten telefon") {
                    Picker("Rola", selection: $storedRole) {
                        ForEach(PhoneRole.allCases) { Text($0.name).tag($0.rawValue) }
                    }
                    if let role = PhoneRole(rawValue: storedRole), store.serverState.phase != .idle, !store.isOffline(role.caseRole) {
                        Button("Symuluj brak serwera na tym telefonie (8 s)") { store.simulateServerLoss(for: role.caseRole); dismiss() }
                    }
                }
                Section("Inne telefony w pokazie") {
                    NavigationLink { RoleScreen(role: .caregiverB) } label: { Label("Opiekun B", systemImage: "b.circle") }
                    NavigationLink { RoleScreen(role: .desk) } label: { Label("Dyżur demo", systemImage: "headphones") }
                    NavigationLink { AllRolesView(openRole: { _ in }) } label: { Label("Wszyscy razem", systemImage: "square.grid.2x2") }
                }
                Section {
                    Text("Czasy w demo są parametrami pokazu, nie zasadami klinicznymi. Dane fikcyjne, nic nie jest wysyłane.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Panel pokazu")
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Zamknij") { dismiss() } } }
        }
    }
}
