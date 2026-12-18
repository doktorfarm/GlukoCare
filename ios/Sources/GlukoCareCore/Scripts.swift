// Scripted demo scenarios ("Tryb pokazu"), ported from the catalog in worker/index.js. Each step: time after the start,
// actor, label, and the fields it changes. A field set "at this step" takes the step's time.

import Foundation

enum Scripts {
    typealias Patch = (inout CaseState, Millis) -> Void
    struct Step { let offset: Millis; let actor: String; let label: String; let patch: Patch? }

    static func step(_ offset: Millis, _ actor: String, _ label: String, _ patch: Patch? = nil) -> Step {
        Step(offset: offset, actor: actor, label: label, patch: patch)
    }

    static let sensorOn = step(0, "System", "Uruchomiono fikcyjny sensor")
    static let alertSaved = step(6400, "System", "Alert zapisany na serwerze") { s, at in s.phase = .alert; s.received = at }
    static let acceptA = step(8900, "Opiekun A", "Przejmuje alert") { s, at in s.phase = .accepted; s.acceptedBy = .caregiverA; s.accepted = at }
    static let failA = step(11300, "Opiekun A", "Nie nawiązano kontaktu. Sprawa wraca do kolejki B.") { s, at in
        s.phase = .backup; s.acceptedBy = nil; s.accepted = nil; s.failedA = at; s.backupAt = at }
    static let acceptB = step(13700, "Opiekun B", "Przejmuje alert") { s, at in s.phase = .accepted; s.acceptedBy = .caregiverB; s.accepted = at }
    static func contactAt(_ offset: Millis, _ actor: String) -> Step {
        step(offset, actor, "Potwierdza kontakt") { s, at in s.phase = .contacted; s.contacted = at }
    }
    static let toDesk = step(16100, "Opiekun B", "Nie nawiązano kontaktu. Sprawa trafia do kolejki dyżuru demo.") { s, at in
        s.phase = .noContact; s.failedB = at; s.deskPhase = .waiting; s.deskStart = at }
    static let deskTake = step(18500, "Dyżur demo", "Przejmuje sprawę") { s, at in s.deskPhase = .owned; s.deskTaken = at }
    static let deskTry = step(21300, "Dyżur demo", "Zapisuje próbę kontaktu") { s, at in s.deskPhase = .attempted; s.deskAttempt = at }

    static let catalog: [Scenario: [Step]] = [
        .quick: [
            sensorOn, alertSaved,
            step(7100, "System", "Telefon A potwierdził odbiór alertu"),
            acceptA, contactAt(11300, "Opiekun A"),
        ],
        .delivery: [
            sensorOn,
            step(6400, "System", "Próba dostarczenia alertu do A") { s, at in s.phase = .alert; s.received = at; s.deliveryA = .pending },
            step(7700, "System", "Potwierdzony błąd dostawy do A") { s, at in s.phase = .backup; s.deliveryA = .failed; s.backupAt = at },
            step(8500, "System", "Telefon B potwierdził odbiór alertu"),
            step(10300, "Opiekun B", "Przejmuje alert") { s, at in s.phase = .accepted; s.acceptedBy = .caregiverB; s.accepted = at },
            step(12800, "System", "A wraca online i otwiera spóźniony alert. Sprawa nadal należy do B.") { s, _ in s.lateA = true },
            contactAt(15400, "Opiekun B"),
        ],
        .unknown: [
            sensorOn,
            step(6400, "System", "Kanał przyjął alert dla A do wysłania. To nie jest potwierdzenie odbioru.") { s, at in
                s.phase = .alert; s.received = at; s.deliveryA = .pending },
            step(9500, "System", "Nie potwierdzono dostarczenia do A. Wysłano próbę do B.") { s, at in
                s.phase = .backup; s.deliveryA = .unknown; s.backupAt = at },
            step(10500, "System", "Telefon B potwierdził odbiór alertu"),
            step(13000, "Opiekun B", "Przejmuje alert") { s, at in s.phase = .accepted; s.acceptedBy = .caregiverB; s.accepted = at },
            contactAt(15400, "Opiekun B"),
        ],
        .noContact: [
            sensorOn, alertSaved,
            step(7200, "System", "Telefon A potwierdził odbiór alertu"),
            acceptA, failA, acceptB,
            step(16100, "Opiekun B", "Nie nawiązano kontaktu. Sprawa pozostaje otwarta.") { s, at in s.phase = .noContact; s.failedB = at },
        ],
        .desk: [
            sensorOn, alertSaved,
            step(7200, "System", "Telefon A potwierdził odbiór alertu"),
            acceptA, failA, acceptB, toDesk, deskTake, deskTry,
            step(24100, "Dyżur demo", "Potwierdza kontakt. To nie jest potwierdzenie udzielenia pomocy.") { s, at in s.deskPhase = .confirmed; s.deskEnded = at },
        ],
        .deskFail: [
            sensorOn, alertSaved,
            step(7200, "System", "Telefon A potwierdził odbiór alertu"),
            acceptA, failA, acceptB, toDesk, deskTake, deskTry,
            step(24100, "Dyżur demo", "Nie nawiązano kontaktu. Sprawa pozostaje otwarta.") { s, at in s.deskPhase = .unresolved; s.deskEnded = at },
        ],
        .sensorLoss: [
            sensorOn,
            step(2800, "Sensor demo", "Ostatnia odebrana próbka"),
            step(4800, "System", "Brak nowych danych. Trend zatrzymany; nie utworzono alertu z nieaktualnych danych.") { s, _ in
                s.phase = .sensorStale; s.sensorStale = true },
        ],
    ]

    static func state(_ row: CaseRecord, now: Millis, since: Millis, index: Int) -> CaseState {
        let events = catalog[row.scenario] ?? []
        let maxIndex = row.scenario == .sensorLoss ? min(index, 7) : index
        var s = CaseState(now: now)
        s.run = row.run
        s.scenario = row.scenario
        s.started = row.started
        s.phase = .monitoring
        s.samples = Array(DemoParameters.values[0...maxIndex])
        s.sampleObservedAt = row.started + maxIndex * DemoParameters.sampleInterval
        s.scenarioComplete = since >= (events.last?.offset ?? 0)
        var timeline: [TimelineEntry] = []
        for e in events {
            if e.offset > since { break }
            let at = row.started + e.offset
            timeline.append(TimelineEntry(at: at, offset: e.offset, actor: e.actor, label: e.label))
            e.patch?(&s, at)
        }
        s.timeline = timeline
        return s
    }
}
