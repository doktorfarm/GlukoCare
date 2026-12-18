// The simulated server and the four simulated devices on one phone. The server keeps one case (CaseRecord); each role
// reads it through its own DeviceLink, so one device can lose the server while the others go on. Nothing leaves the
// phone: no network, no notifications, no SMS, no GPS, fictional data only.

import Foundation
import SwiftUI
import GlukoCareCore

@MainActor
final class SimulationStore: ObservableObject {
    /// The simulated server's case.
    @Published private(set) var record: CaseRecord?
    @Published private(set) var now: Millis = SimulationStore.clock()
    @Published private(set) var links: [Role: DeviceLink] = Dictionary(uniqueKeysWithValues: Role.allCases.map { ($0, DeviceLink()) })
    /// What each role's device shows, refreshed on every tick and after every step.
    @Published private(set) var views: [Role: DeviceView] = [:]
    /// The last refusal per role, shown under its buttons until the next step.
    @Published var notice: [Role: String] = [:]

    private var timer: Timer?

    nonisolated static func clock() -> Millis { Int(Date().timeIntervalSince1970 * 1000) }

    init() {
        refresh()
        timer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.tick() }
        }
    }

    func tick() {
        now = Self.clock()
        // The server takes its own steps when read: the alert at its time, a take-over that ran out of time.
        if let advanced = CaseEngine.advanced(record, now: now), advanced != record { record = advanced }
        refresh()
    }

    /// Each device reads the server through its own link; a device without the server keeps its last answer.
    private func refresh() {
        let server = serverState
        var newLinks = links
        var newViews: [Role: DeviceView] = [:]
        for role in Role.allCases {
            var link = newLinks[role] ?? DeviceLink()
            newViews[role] = link.receive(server, now: now)
            newLinks[role] = link
        }
        links = newLinks
        views = newViews
    }

    var serverState: CaseState { CaseEngine.state(record, now: now) }

    /// What the given role's device shows now.
    func view(for role: Role) -> DeviceView {
        views[role] ?? DeviceView(state: CaseState(now: now), offline: false, lastAnswerAt: nil)
    }

    func isOffline(_ role: Role) -> Bool { links[role]?.isOffline(now: now) ?? false }

    /// Starts a run. `offsetSeconds` starts it that long ago (used only by the launch arguments for screenshots).
    func start(_ scenario: Scenario, offsetSeconds: Double = 0) {
        now = Self.clock()
        record = CaseEngine.start(scenario, now: now - Int(offsetSeconds * 1000))
        notice = [:]
        links = Dictionary(uniqueKeysWithValues: Role.allCases.map { ($0, DeviceLink()) })
        refresh()
    }

    /// A step from one device, for the run that device saw. A refused step changes nothing and says why.
    func perform(_ action: CaseAction, as role: Role) {
        now = Self.clock()
        guard !isOffline(role) else {
            notice[role] = "Brak połączenia z serwerem. Krok nie został wysłany."
            return
        }
        guard let seenRun = links[role]?.lastState?.run else {
            notice[role] = "Stan już się zmienił lub krok nie jest dostępny."
            return
        }
        do {
            record = try CaseEngine.perform(action, role: role, run: seenRun, record: record, now: now)
            notice[role] = nil
        } catch let error as CaseError {
            notice[role] = error.message
        } catch {
            notice[role] = "Serwer demo jest chwilowo niedostępny."
        }
        refresh()
    }

    func simulateServerLoss(for role: Role) {
        now = Self.clock()
        links[role]?.startOutage(now: now)
        notice[role] = nil
        refresh()
    }

    func restoreServer(for role: Role) {
        now = Self.clock()
        links[role]?.restore(now: now)
        refresh()
    }
}

enum TimeText {
    static let formatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "pl_PL")
        f.timeZone = TimeZone(identifier: "Europe/Warsaw")
        f.dateFormat = "HH:mm:ss"
        return f
    }()

    static func time(_ ms: Millis?) -> String {
        guard let ms else { return "—" }
        return formatter.string(from: Date(timeIntervalSince1970: Double(ms) / 1000))
    }
}
