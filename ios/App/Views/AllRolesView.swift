import SwiftUI
import GlukoCareCore

/// Patient, A, B and the demo desk side by side, on the same simulation ("/razem" in the web demo).
/// Each tile is that person's own device view, so a device without the server shows its own old answer.
struct AllRolesView: View {
    let openRole: (Role) -> Void
    @EnvironmentObject private var store: SimulationStore

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                FictionBanner()
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 160), spacing: 12)], spacing: 12) {
                    ForEach(Role.allCases) { role in
                        let view = store.view(for: role)
                        let status = RoleStatusRules.status(view.state, role: role)
                        Button { openRole(role) } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Label(role.name, systemImage: role.symbol).font(.headline)
                                Text(status.title).font(.subheadline.weight(.semibold)).foregroundStyle(view.offline ? .gray : status.tone.color)
                                if view.offline { Text("Brak łączności").font(.caption).foregroundStyle(.orange) }
                                if let value = view.state.lastReading {
                                    Text("\(value) mg/dl\(view.offline || view.state.readingIsStale ? " (nieaktualny)" : "")").font(.caption.monospacedDigit())
                                }
                                if view.state.needsAttention(of: role) {
                                    Text("Ma krok do wykonania").font(.caption.weight(.bold)).foregroundStyle(.red)
                                }
                            }
                            .frame(maxWidth: .infinity, minHeight: 120, alignment: .topLeading)
                            .card()
                        }
                        .buttonStyle(.plain)
                    }
                }
                Text(RoleStatusRules.owner(store.serverState)).font(.subheadline.weight(.semibold))
                Text("Stuknij kafelek, aby otworzyć widok tej osoby.").font(.footnote).foregroundStyle(.secondary)
            }
            .padding()
        }
        .navigationTitle("Wszystkie role")
        .background(Color(.systemGroupedBackground))
    }
}
