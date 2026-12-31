import SwiftUI
import GlukoCareCore

/// The family phone, the same screen as the parent's phone on the web (2026-12-29): the reading first, then what is
/// happening, who reacts and the steps of the alarm. The child's phone has nothing to confirm; the watching parent has no
/// buttons; a parent who also acts as carer A gets carer A's next allowed step under "Kto reaguje".
struct FamilyPhoneView: View {
    let role: PhoneRole
    @EnvironmentObject private var store: SimulationStore
    @AppStorage(roleStorageKey) private var storedRole: String = ""

    var body: some View {
        let view = store.view(for: role.caseRole)
        let s = view.state
        let who = FamilyRules.whoReacts(s)
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                header
                if let note = view.offlineNote { OfflineCard(note: note, lastAnswerAt: view.lastAnswerAt, role: role.caseRole) }
                FamilyReadingCard(view: view)
                Text(FamilyRules.whatIsHappening(s, role: role))
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(.white)
                    .famCard(tone: s.phase == .idle || s.phase == .monitoring ? .plain : who.tone)
                    .accessibilityIdentifier("famMsg")
                if role != .child {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Kto reaguje").font(.subheadline).foregroundStyle(.white.opacity(0.7))
                        Text(who.text).font(.headline).foregroundStyle(.white)
                        if role.acts { ActingButtons(state: s, offline: view.offline) }
                    }
                    .famCard(tone: who.tone)
                    .accessibilityIdentifier("famReact")
                    if role == .parent {
                        Button { storedRole = PhoneRole.parentActing.rawValue } label: {
                            Text("Działam też jako opiekun A: przejmuję kontakt →").frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.bordered).tint(.purple)
                    } else {
                        Button { storedRole = PhoneRole.parent.rawValue } label: {
                            Text("Tylko podgląd, bez przycisków").frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.bordered).tint(.gray).font(.footnote)
                    }
                }
                let steps = FamilyRules.steps(s)
                if !steps.isEmpty { FamilySteps(steps: steps) }
                if s.phase != .idle { CaseHistoryCard(report: CaseReporter.report(s)) }
                Text(role == .child
                     ? "Nie musisz niczego potwierdzać. Telefon niczego nie wysyła i nie podaje dawek. Dane fikcyjne."
                     : "Ten telefon nie wysyła SMS-ów ani powiadomień poza pokazem i nie podaje dawek. Kontakt nie jest potwierdzeniem pomocy.")
                    .font(.footnote).foregroundStyle(.white.opacity(0.6))
            }
            .padding()
        }
        .background(FamilyBackground())
        .navigationTitle(role == .child ? "Mój czujnik" : "Moje dziecko")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var header: some View {
        HStack {
            Circle().fill(LinearGradient(colors: [.white, .purple.opacity(0.7)], startPoint: .topLeading, endPoint: .bottomTrailing))
                .frame(width: 22, height: 22)
            Text("GlukoCare").font(.title3.weight(.bold)).foregroundStyle(.white)
            Spacer()
            Text(role == .child ? "DZIECKO" : role == .parent ? "RODZIC · PODGLĄD" : "OPIEKUN A")
                .font(.caption.weight(.bold)).foregroundStyle(.purple.opacity(0.9))
                .padding(.horizontal, 10).padding(.vertical, 5)
                .overlay(Capsule().stroke(.purple.opacity(0.6)))
                .accessibilityIdentifier("famPill")
        }
    }
}

/// The reading first: big number, unit, and whether it is current. An old reading is never shown as a fresh one.
struct FamilyReadingCard: View {
    let view: DeviceView

    var body: some View {
        let s = view.state
        let old = view.offline || s.readingIsStale
        VStack(alignment: .leading, spacing: 6) {
            if let value = s.lastReading {
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text("\(value)").font(.system(size: 56, weight: .bold, design: .rounded))
                        .foregroundStyle(old ? Color.gray : value < 70 ? Color.red : Color.white)
                    Text("mg/dl").font(.headline).foregroundStyle(.white.opacity(0.7))
                    Spacer()
                    if old {
                        Text("nieaktualny").font(.caption.weight(.semibold)).padding(.horizontal, 8).padding(.vertical, 4)
                            .background(Capsule().fill(Color.gray.opacity(0.3))).foregroundStyle(.white)
                    }
                }
                Text(old ? view.readingLabel : "Pomiar: \(TimeText.time(s.sampleObservedAt)) · czujnik (dane fikcyjne)")
                    .font(.caption).foregroundStyle(.white.opacity(0.6))
                TrendChart(samples: s.samples, stale: old).frame(height: 110)
            } else {
                Text("—").font(.system(size: 56, weight: .bold, design: .rounded)).foregroundStyle(.gray)
                Text("brak odczytu z czujnika").font(.subheadline).foregroundStyle(.white.opacity(0.6))
            }
        }
        .famCard(tone: .plain)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("famGlu")
    }
}

/// Carer A's next allowed step, only on the phone of a parent who chose to act.
struct ActingButtons: View {
    let state: CaseState
    let offline: Bool
    @EnvironmentObject private var store: SimulationStore

    var body: some View {
        let actions = CaseEngine.allowedActions(state, role: .caregiverA)
        VStack(alignment: .leading, spacing: 8) {
            if actions.isEmpty {
                Text("Teraz nie masz kroku do wykonania.").font(.footnote).foregroundStyle(.white.opacity(0.6))
            }
            ForEach(actions, id: \.self) { action in
                Button { store.perform(action, as: .caregiverA) } label: {
                    Text(action.title).frame(maxWidth: .infinity).padding(.vertical, 6)
                }
                .buttonStyle(.borderedProminent)
                .tint(action == .failedContact ? .gray : .purple)
                .disabled(offline)
            }
            if let notice = store.notice[.caregiverA] {
                Label(notice, systemImage: "info.circle").font(.footnote).foregroundStyle(.orange)
            }
        }
    }
}

struct FamilySteps: View {
    let steps: [FamilyStep]

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Przebieg alarmu").font(.subheadline).foregroundStyle(.white.opacity(0.7))
            ForEach(Array(steps.enumerated()), id: \.offset) { _, step in
                HStack(spacing: 10) {
                    Image(systemName: symbol(step.mark)).foregroundStyle(color(step.mark))
                    Text(step.mark == .skip ? step.label + " (nie było potrzeby)" : step.label)
                        .foregroundStyle(step.mark == .todo || step.mark == .skip ? Color.white.opacity(0.5) : Color.white)
                        .fontWeight(step.mark == .now ? .bold : .regular)
                }
                .accessibilityElement(children: .combine)
            }
        }
        .famCard(tone: .plain)
    }

    private func symbol(_ m: FamilyStep.Mark) -> String {
        switch m { case .done: return "checkmark.circle.fill"; case .now: return "circle.inset.filled"; case .skip: return "minus.circle"; case .todo: return "circle" }
    }
    private func color(_ m: FamilyStep.Mark) -> Color {
        switch m { case .done: return .green; case .now: return .orange; case .skip, .todo: return .gray }
    }
}

struct FamilyBackground: View {
    var body: some View {
        LinearGradient(colors: [Color(red: 0.04, green: 0.06, blue: 0.13), Color(red: 0.07, green: 0.12, blue: 0.29)],
                       startPoint: .top, endPoint: .bottom)
            .ignoresSafeArea()
    }
}

extension FamilyLine.Tone {
    var color: Color {
        switch self { case .plain: return .white.opacity(0.12); case .info: return .blue.opacity(0.6); case .ok: return .green.opacity(0.6); case .bad: return .red.opacity(0.7) }
    }
}

extension View {
    func famCard(tone: FamilyLine.Tone) -> some View {
        self.padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color.white.opacity(0.05)))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(tone.color, lineWidth: tone == .plain ? 1 : 2))
    }
}
