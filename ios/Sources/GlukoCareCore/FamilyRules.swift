// What the family phones show from the same case: the child's phone and the parent's phone (2026-12-29: one app,
// two roles). Ported from familyWords() in worker/index.js, so the native app says the same sentences as the web page.
// A watching parent only reads; a parent who also acts as carer A uses carer A's steps. The child never has to confirm
// anything. Pending delivery, a take-over and a contact stay different lines; contact is never called help.

import Foundation

/// Who uses this phone. The app asks once and keeps the answer; the demo panel can change it.
public enum PhoneRole: String, CaseIterable, Codable, Sendable, Identifiable {
    /// The child with the sensor: the reading first, nothing to confirm.
    case child = "dziecko"
    /// The parent who watches: the reading, what is happening and who reacts, no buttons.
    case parent = "rodzic"
    /// The parent who also acts as carer A: the same screen plus carer A's next allowed step.
    case parentActing = "opiekun"

    public var id: String { rawValue }

    public var name: String {
        switch self {
        case .child: return "Dziecko"
        case .parent: return "Rodzic"
        case .parentActing: return "Rodzic jako opiekun A"
        }
    }

    /// Whose view of the case this phone reads, and whose steps it may send.
    public var caseRole: Role {
        switch self {
        case .child: return .patient
        case .parent, .parentActing: return .caregiverA
        }
    }

    /// Whether this phone shows any step button. The child and the watching parent never do.
    public var acts: Bool { self == .parentActing }
}

public struct FamilyLine: Equatable, Sendable {
    public enum Tone: String, Sendable { case plain, info, ok, bad }
    public let text: String
    public let tone: Tone
}

public struct FamilyStep: Equatable, Sendable {
    public enum Mark: String, Sendable { case todo, now, done, skip }
    public let label: String
    public let mark: Mark
}

public enum FamilyRules {
    /// "Kto reaguje": one sentence about the family alarm, the same words as familyWords() on the web.
    public static func whoReacts(_ s: CaseState, adult: Bool = false) -> FamilyLine {
        let a = adult ? "opiekun A (bliska osoba)" : "opiekun A (rodzic)"
        func who(_ r: Role?) -> String { r == .caregiverA ? a : r == .caregiverB ? "opiekun B" : "opiekun" }
        let confirmedByLoop = s.safety?.closedAt != nil && s.safetyConfirmed != nil
        let text: String
        if s.phase == .contacted { text = "Kontakt potwierdził \(who(s.acceptedBy)). To nie jest potwierdzenie pomocy." }
        else if s.deskPhase == .confirmed { text = "Dyżur potwierdził kontakt. To nie jest potwierdzenie pomocy." }
        else if confirmedByLoop { text = "Kontakt potwierdzony w pętli bezpieczeństwa. To nie jest potwierdzenie pomocy." }
        else if s.deskPhase == .unresolved || s.deskPhase == .unattended || s.deskPhase == .noResult { text = "Dyżur bez kontaktu. Sprawa zostaje otwarta." }
        else if s.deskPhase != nil { text = "Opiekunowie bez kontaktu: sprawa u dyżuru." }
        else if s.phase == .accepted { text = "Alarm przejął \(who(s.acceptedBy)). Kontakt nie jest jeszcze potwierdzony." }
        else if s.phase == .alert { text = "Alarm u opiekuna A (\(adult ? "bliska osoba" : "rodzic")). Nikt go jeszcze nie przejął." }
        else if s.phase == .backup { text = "Opiekun A nie zareagował. Alarm u opiekuna B." }
        else if s.phase == .monitoring || s.phase == .sensorStale { text = "Czujnik działa. Alarmu do bliskich nie ma." }
        else if s.phase == .idle { text = "Brak alarmu." }
        else { text = "Alarm do bliskich: brak przejęcia." }
        let tone: FamilyLine.Tone
        if s.phase == .contacted || s.deskPhase == .confirmed || confirmedByLoop { tone = .ok }
        else if s.phase == .accepted || s.deskPhase == .owned || s.deskPhase == .attempted { tone = .info }
        else if s.phase == .idle || s.phase == .monitoring || s.phase == .sensorStale { tone = .plain }
        else { tone = .bad }
        return FamilyLine(text: text, tone: tone)
    }

    /// "Co się dzieje": the main sentence of a family phone. A stale reading is never shown as a fresh one.
    public static func whatIsHappening(_ s: CaseState, role: PhoneRole) -> String {
        if s.phase == .idle {
            return role == .child ? "Brak sprawy. Czujnik pokaże tu odczyt, gdy symulacja ruszy."
                : "Brak sprawy. Gdy czujnik wykryje zagrożenie, zobaczysz tu, co się dzieje i kto się nim zajmuje."
        }
        if s.phase == .sensorStale || s.sensorStale { return "Brak nowych danych z czujnika. Ostatni odczyt nie jest bieżący, więc nie powstaje z niego alarm." }
        if s.sensorLost != nil && s.received == nil { return "Brak nowej próbki z czujnika. Czekamy, zanim uznamy odczyt za nieaktualny." }
        if s.phase == .monitoring { return role == .child ? "Czujnik działa. Nic nie musisz robić." : "Czujnik działa. Odczyty w normie demo, alarmu nie ma." }
        let open = CaseReporter.report(s).state != .closed
        if role == .child {
            if !open { return "Ktoś z bliskich potwierdził kontakt z Tobą. Nie musisz niczego potwierdzać." }
            return "Niski odczyt. GlukoCare powiadamia bliskich. Nie musisz niczego potwierdzać."
        }
        if !open { return "Kontakt potwierdzony. Sprawa zamknięta. To nie jest potwierdzenie pomocy." }
        return "Niski odczyt u dziecka. Sprawa jest otwarta, dopóki ktoś nie potwierdzi kontaktu."
    }

    /// The steps of the family alarm, in order, marked for this case. Steps that did not happen are "skip".
    public static func steps(_ s: CaseState) -> [FamilyStep] {
        guard s.phase != .idle, s.received != nil || s.phase == .alert || s.phase == .backup || s.deskPhase != nil || s.phase == .accepted || s.phase == .contacted else {
            return []
        }
        let closedByFamily = s.phase == .contacted
        let closed = CaseReporter.report(s).state == .closed
        let reachedB = s.backupAt != nil || s.phase == .backup || s.acceptedBy == .caregiverB || s.deskPhase != nil
        let reachedDesk = s.deskPhase != nil
        func mark(done: Bool, now: Bool, skip: Bool = false) -> FamilyStep.Mark { skip ? .skip : done ? .done : now ? .now : .todo }
        return [
            FamilyStep(label: "Niski odczyt z czujnika", mark: .done),
            FamilyStep(label: "Alarm u opiekuna A", mark: mark(done: s.phase != .alert, now: s.phase == .alert)),
            FamilyStep(label: "Alarm u opiekuna B", mark: mark(done: reachedB && s.phase != .backup, now: s.phase == .backup,
                                                              skip: !reachedB && (s.acceptedBy == .caregiverA || closedByFamily))),
            FamilyStep(label: "Dyżur GlukoCare", mark: mark(done: s.deskPhase == .confirmed, now: reachedDesk && s.deskPhase != .confirmed,
                                                           skip: !reachedDesk && (s.phase == .accepted || closedByFamily))),
            FamilyStep(label: "Kontakt potwierdzony", mark: mark(done: closed, now: false)),
        ]
    }
}
