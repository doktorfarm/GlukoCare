import SwiftUI
import GlukoCareCore

/// What one person sees on their phone: status, last reading with trend, the next allowed step, the case history.
struct RoleScreen: View {
    let role: Role
    @EnvironmentObject private var store: SimulationStore

    var body: some View {
        let view = store.view(for: role)
        let state = view.state
        let status = RoleStatusRules.status(state, role: role)
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                FictionBanner()
                if let note = view.offlineNote { OfflineCard(note: note, lastAnswerAt: view.lastAnswerAt, role: role) }
                StatusCard(status: status, offline: view.offline)
                ReadingCard(view: view)
                ActionsCard(role: role, state: state, offline: view.offline)
                if role == .patient { ScenarioCard() }
                if state.phase != .idle { CaseHistoryCard(report: CaseReporter.report(state)) }
                Text("Czasy w demo są parametrami pokazu, nie zasadami klinicznymi. Aplikacja nie podaje dawek.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .padding()
        }
        .navigationTitle(role.name)
        .background(Color(.systemGroupedBackground))
    }
}

struct StatusCard: View {
    let status: RoleStatus
    let offline: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(status.title, systemImage: status.tone.symbol)
                .font(.title3.weight(.bold))
                .foregroundStyle(offline ? .gray : status.tone.color)
            Text(status.detail).font(.body)
            Divider()
            Text(status.owner).font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
        }
        .card()
        .accessibilityElement(children: .combine)
    }
}

struct OfflineCard: View {
    let note: String
    let lastAnswerAt: Millis?
    let role: Role
    @EnvironmentObject private var store: SimulationStore

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("Brak łączności", systemImage: "wifi.slash").font(.headline).foregroundStyle(.orange)
            Text(note)
            Text("Ostatnia odpowiedź serwera: \(TimeText.time(lastAnswerAt))").font(.subheadline).foregroundStyle(.secondary)
            Button("Przywróć połączenie z serwerem") { store.restoreServer(for: role) }
                .buttonStyle(.bordered)
        }
        .card()
    }
}

struct ReadingCard: View {
    let view: DeviceView

    var body: some View {
        let s = view.state
        VStack(alignment: .leading, spacing: 8) {
            Text(view.readingLabel).font(.subheadline).foregroundStyle(.secondary)
            if let value = s.lastReading {
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text("\(value)").font(.system(size: 48, weight: .bold, design: .rounded))
                        .foregroundStyle(view.offline || s.readingIsStale ? .secondary : .primary)
                    Text("mg/dl").font(.headline).foregroundStyle(.secondary)
                    if view.offline || s.readingIsStale {
                        Text("może być nieaktualny").font(.caption).padding(4)
                            .background(Capsule().fill(Color.gray.opacity(0.2)))
                    }
                }
                Text("Pomiar: \(TimeText.time(s.sampleObservedAt))").font(.caption).foregroundStyle(.secondary)
                TrendChart(samples: s.samples, stale: view.offline || s.readingIsStale)
                    .frame(height: 140)
            } else {
                Text("Ostatni odczyt: brak").font(.headline)
            }
        }
        .card()
    }
}

struct ActionsCard: View {
    let role: Role
    let state: CaseState
    let offline: Bool
    @EnvironmentObject private var store: SimulationStore

    var body: some View {
        let actions = CaseEngine.allowedActions(state, role: role)
        VStack(alignment: .leading, spacing: 10) {
            if actions.isEmpty {
                Text(state.phase == .idle ? "Brak symulacji." : "Teraz nie masz kroku do wykonania.")
                    .foregroundStyle(.secondary)
            }
            ForEach(actions, id: \.self) { action in
                Button { store.perform(action, as: role) } label: {
                    Text(action.title).frame(maxWidth: .infinity).padding(.vertical, 6)
                }
                .buttonStyle(.borderedProminent)
                .tint(action == .failedContact || action == .deskFail ? .gray : .accentColor)
                .disabled(offline)
            }
            if let notice = store.notice[role] {
                Label(notice, systemImage: "info.circle").font(.footnote).foregroundStyle(.orange)
            }
            if state.phase != .idle && !offline {
                Button("Symuluj brak serwera (8 s)") { store.simulateServerLoss(for: role) }
                    .font(.footnote)
                    .buttonStyle(.bordered)
            }
        }
        .card()
    }
}

struct ScenarioCard: View {
    @EnvironmentObject private var store: SimulationStore

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Symulacja").font(.headline)
            Button { store.start(.manual) } label: {
                Label("Uruchom symulację (tryb ręczny)", systemImage: "play.fill").frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            Text("Tryb pokazu: gotowe scenariusze").font(.subheadline).foregroundStyle(.secondary)
            ForEach(Scenario.allCases.filter { $0 != .manual }) { scenario in
                Button(scenario.name) { store.start(scenario) }
                    .buttonStyle(.bordered)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .card()
    }
}

struct CaseHistoryCard: View {
    let report: CaseReport
    @State private var expanded = false

    var body: some View {
        DisclosureGroup(isExpanded: $expanded) {
            VStack(alignment: .leading, spacing: 8) {
                ForEach(Array(report.rows.enumerated()), id: \.offset) { _, row in
                    HStack(alignment: .top) {
                        Text(TimeText.time(row.at)).font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                        VStack(alignment: .leading) {
                            Text(row.actor).font(.caption.weight(.semibold))
                            Text(row.text).font(.callout)
                        }
                    }
                }
                ForEach(report.notes, id: \.self) { Text($0).font(.caption2).foregroundStyle(.secondary) }
                ShareLink(item: plainText) { Label("Udostępnij przebieg jako tekst", systemImage: "square.and.arrow.up") }
                    .font(.footnote)
            }
            .padding(.top, 8)
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                Text("Przebieg sprawy").font(.headline)
                Text(report.status).font(.subheadline).foregroundStyle(report.state == .closed ? Color.green : report.state == .open ? Color.purple : Color.secondary)
            }
        }
        .card()
    }

    private var plainText: String {
        (["Przebieg sprawy (dane fikcyjne)", report.status] + report.rows.map { "\(TimeText.time($0.at))  \($0.actor): \($0.text)" } + report.notes)
            .joined(separator: "\n")
    }
}

extension View {
    func card() -> some View {
        self.padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color(.secondarySystemGroupedBackground)))
    }
}
