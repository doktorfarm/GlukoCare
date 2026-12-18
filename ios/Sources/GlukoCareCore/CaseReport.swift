// The case history of one demo run ("Przebieg sprawy"), ported from lib/case-report.mjs. Every step stays a step of
// its own: the channel accepting an alert, a delivery failure, a take-over, an attempted contact and its result are
// never merged. Only a confirmed contact closes the flow, and even then the report says it is not proof that help was
// given. With no contact or no result the case stays open.

import Foundation

public struct CaseRow: Equatable, Sendable {
    public let at: Millis
    public let actor: String
    public let text: String
}

public struct CaseReport: Equatable, Sendable {
    public enum Status: String, Sendable { case none, open, closed }
    public let state: Status
    public let status: String
    public let rows: [CaseRow]
    public let notes: [String]
}

public enum CaseReporter {
    public static let notes = [
        "Wyłącznie dane fikcyjne z symulacji demo. Czasy reakcji to parametry pokazu, nie zasady kliniczne.",
        "Przyjęcie alertu przez kanał, jego dostarczenie, przejęcie, próba kontaktu i wynik to osobne kroki.",
        "Potwierdzony kontakt nie jest dowodem udzielenia pomocy.",
    ]
    static let noHelp = "To nie jest potwierdzenie udzielenia pomocy."

    static func manualRows(_ v: CaseState) -> [CaseRow] {
        var rows: [CaseRow] = []
        func add(_ at: Millis?, _ actor: String, _ text: String) { if let at { rows.append(CaseRow(at: at, actor: actor, text: text)) } }
        add(v.started, "System", "Uruchomiono fikcyjny sensor (tryb ręczny)")
        add(v.sensorLost, "System", "Ostatnie dane z sensora demo")
        add(v.received, "System", "Alert zapisany na serwerze. Dostarczenie do telefonu nie jest w trybie ręcznym potwierdzane.")
        add(v.firstAccepted ?? (v.acceptedBy == .caregiverA ? v.accepted : nil), "Opiekun A", "Przejmuje alert")
        add(v.failedA, "Opiekun A", "Nie nawiązano kontaktu")
        add(v.timedA, "System", "Opiekun A: brak wyniku w terminie")
        add(v.backupAt, "System", "Alert przekazany do opiekuna B")
        add(v.acceptedBy == .caregiverB ? v.accepted : nil, "Opiekun B", "Przejmuje alert")
        add(v.failedB, "Opiekun B", "Nie nawiązano kontaktu")
        add(v.timedB, "System", "Opiekun B: brak wyniku w terminie")
        add(v.contacted, "Opiekun " + (v.acceptedBy?.rawValue ?? "A"), "Potwierdza kontakt. " + noHelp)
        add(v.deskStart, "System", "Sprawa trafia do kolejki dyżuru demo")
        add(v.deskTaken, "Dyżur demo", "Przejmuje sprawę")
        add(v.deskAttempt, "Dyżur demo", "Zapisuje próbę kontaktu")
        add(v.deskMissed, "System", "Dyżur demo: brak wyniku w terminie")
        if v.deskEnded != nil {
            add(v.deskEnded, "Dyżur demo", (v.deskPhase == .confirmed ? "Potwierdza kontakt. " + noHelp : "Nie nawiązano kontaktu") + (v.deskLate ? " (po terminie)" : ""))
        }
        return stableSorted(rows)
    }

    static func safetyRows(_ v: CaseState) -> [CaseRow] {
        guard let s = v.safety else { return [] }
        var rows = s.rounds.map { CaseRow(at: $0.at, actor: "Pętla bezpieczeństwa",
                                          text: "Runda \($0.n): ponowne powiadomienie (\($0.to.joined(separator: ", "))). Symulacja, nic nie wysłano.") }
        if s.count > s.rounds.count {
            rows.insert(CaseRow(at: s.rounds[1].at, actor: "Pętla bezpieczeństwa",
                                text: "Pominięto w wydruku \(s.count - s.rounds.count) rund o tej samej treści (razem \(s.count))."), at: 1)
        }
        if let closedAt = s.closedAt, v.safetyConfirmed != nil {
            rows.append(CaseRow(at: closedAt, actor: s.closedBy ?? "System",
                                text: "Potwierdza kontakt w pętli bezpieczeństwa. Pętla zatrzymana. " + noHelp))
        }
        return rows
    }

    static func status(_ v: CaseState) -> (CaseReport.Status, String) {
        if let s = v.safety, s.closedAt != nil, v.safetyConfirmed != nil {
            return (.closed, "Obieg zakończony: \(s.closedBy ?? "System") potwierdził kontakt w pętli bezpieczeństwa. " + noHelp)
        }
        if v.deskPhase == .confirmed { return (.closed, "Obieg zakończony: dyżur demo potwierdził kontakt. " + noHelp) }
        if v.phase == .contacted { return (.closed, "Obieg zakończony: opiekun \(v.acceptedBy?.rawValue ?? "A") potwierdził kontakt. " + noHelp) }
        if v.received == nil {
            if v.phase == .sensorStale || v.sensorStale { return (.none, "Brak alertu: nie docierają nowe dane z sensora, a ze starego odczytu alert nie powstaje.") }
            return (.none, v.phase == .idle ? "Brak symulacji." : "Brak alertu w tej symulacji.")
        }
        let desk: [DeskPhase: String] = [
            .waiting: "sprawa czeka w kolejce dyżuru demo", .owned: "dyżur demo przejął sprawę, bez zapisanej próby kontaktu",
            .attempted: "dyżur demo zapisał próbę kontaktu, bez wyniku", .unresolved: "dyżur demo nie nawiązał kontaktu",
            .unattended: "nikt z dyżuru nie przejął sprawy", .noResult: "brak wyniku od dyżuru demo w terminie",
        ]
        if let dp = v.deskPhase, let text = desk[dp] {
            let loop = v.safety.map { $0.closedAt == nil ? " Pętla bezpieczeństwa ponawia powiadomienia (runda \($0.count), symulacja)." : "" } ?? ""
            return (.open, "Sprawa otwarta: " + text + "." + loop)
        }
        let phase: [Phase: String] = [
            .alert: "alert czeka na opiekuna A", .backup: "alert czeka na opiekuna B",
            .accepted: "opiekun \(v.acceptedBy?.rawValue ?? "A") przejął alert, kontakt nie jest potwierdzony",
            .noContact: "opiekunowie nie potwierdzili kontaktu", .unclaimed: "żaden opiekun nie przejął alertu",
        ]
        return (.open, "Sprawa otwarta: " + (phase[v.phase] ?? "brak potwierdzonego kontaktu") + ".")
    }

    public static func report(_ v: CaseState) -> CaseReport {
        let (state, text) = status(v)
        var rows = v.timeline.map { $0.map { CaseRow(at: $0.at, actor: $0.actor, text: $0.label) } } ?? manualRows(v)
        let loop = safetyRows(v)
        if !loop.isEmpty { rows = stableSorted(rows + loop) }
        return CaseReport(state: state, status: text, rows: rows, notes: notes)
    }

    /// Array.sort in JavaScript is stable; keep equal times in the order they were added.
    static func stableSorted(_ rows: [CaseRow]) -> [CaseRow] {
        rows.enumerated().sorted { $0.element.at != $1.element.at ? $0.element.at < $1.element.at : $0.offset < $1.offset }.map(\.element)
    }
}
