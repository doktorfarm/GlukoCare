// What each person sees at the top of their screen: one short title and one sentence, in Polish, from the same state.
// Delivery pending, a delivery failure, a take-over and a contact are different lines; contact is never called help.

import Foundation

public struct RoleStatus: Equatable, Sendable {
    public enum Tone: String, Sendable { case calm, attention, urgent, open, closed, stale }
    public let title: String
    public let detail: String
    public let tone: Tone
    /// Who leads the case now, in one line, the same for every role.
    public let owner: String
}

public enum RoleStatusRules {
    public static func owner(_ s: CaseState) -> String {
        if s.phase == .idle { return "Brak symulacji" }
        if s.phase == .contacted { return "Sprawa zamknięta: kontakt potwierdził opiekun \(s.acceptedBy?.rawValue ?? "A")" }
        if let loop = s.safety, loop.closedAt != nil, s.safetyConfirmed != nil { return "Sprawa zamknięta: kontakt potwierdził \(loop.closedBy ?? "System") w pętli bezpieczeństwa" }
        switch s.deskPhase {
        case .confirmed: return "Sprawa zamknięta: kontakt potwierdzony przez dyżur demo"
        case .waiting: return "Sprawa otwarta · czeka na dyżur demo"
        case .owned, .attempted: return "Sprawa otwarta · prowadzi: dyżur demo"
        case .unresolved: return "Sprawa otwarta · dyżur nie nawiązał kontaktu"
        case .noResult: return "Sprawa otwarta · dyżur nie podał wyniku w terminie"
        case .unattended: return "Sprawa otwarta · nikt z dyżuru nie przejął sprawy"
        case nil: break
        }
        switch s.phase {
        case .alert: return "Sprawa otwarta · czeka na opiekuna A"
        case .backup: return "Sprawa otwarta · czeka na opiekuna B"
        case .accepted: return "Sprawa otwarta · prowadzi: opiekun \(s.acceptedBy?.rawValue ?? "A")"
        case .noContact, .unclaimed: return "Sprawa otwarta · bez potwierdzonego kontaktu"
        default: return "Monitorowanie, brak alertu"
        }
    }

    public static func status(_ s: CaseState, role: Role) -> RoleStatus {
        let owner = owner(s)
        func r(_ t: String, _ d: String, _ tone: RoleStatus.Tone) -> RoleStatus { RoleStatus(title: t, detail: d, tone: tone, owner: owner) }
        let help = " To nie jest potwierdzenie udzielenia pomocy."

        if s.phase == .idle { return r("Brak symulacji", "Uruchom symulację w widoku pacjenta.", .calm) }
        if s.phase == .sensorStale || (s.received == nil && s.sensorStale) {
            return r("Brak nowych danych z sensora", "Ostatni odczyt nie jest bieżący. Demo nie generuje alertu na podstawie starego odczytu.", .stale)
        }
        if s.sensorLost != nil && s.received == nil {
            return r("Brak nowej próbki", "Brak nowej próbki z sensora. Czekamy, zanim uznamy odczyt za nieaktualny.", .attention)
        }
        if s.phase == .monitoring { return r("Monitorowanie", "Fikcyjny sensor wysyła odczyty. Brak alertu.", .calm) }

        // Closed flows, the same words for everyone.
        if s.phase == .contacted { return r("Kontakt potwierdzony", "Opiekun \(s.acceptedBy?.rawValue ?? "A") potwierdził kontakt." + help, .closed) }
        if let loop = s.safety, loop.closedAt != nil, s.safetyConfirmed != nil {
            return r("Kontakt potwierdzony", "\(loop.closedBy ?? "System") potwierdził kontakt w pętli bezpieczeństwa." + help, .closed)
        }
        if s.deskPhase == .confirmed { return r("Kontakt potwierdzony przez dyżur demo", "Dyżur demo potwierdził kontakt\(s.deskLate ? " (po terminie)" : "")." + help, .closed) }

        let loopLine = s.safety.flatMap { $0.isActive ? " " + SafetyLoopRules.line($0) : nil } ?? ""
        let left = s.secondsLeft.map { " Pozostało \($0) s." } ?? ""
        switch role {
        case .patient:
            switch s.phase {
            case .alert, .backup:
                if s.deliveryA == .pending { return r("Niski odczyt demo", "Kanał przyjął alert dla A do wysłania. To nie jest potwierdzenie odbioru.", .urgent) }
                return r("Niski odczyt demo", "Alert czeka na opiekuna \(s.phase == .alert ? "A" : "B"). Nikt jeszcze go nie przejął.", .urgent)
            case .accepted: return r("Opiekun \(s.acceptedBy?.rawValue ?? "A") reaguje", "Opiekun przejął alert. Kontakt nie jest jeszcze potwierdzony.", .attention)
            default: return r("Sprawa otwarta", deskText(s) + loopLine, .open)
            }
        case .caregiverA, .caregiverB:
            if s.target == role { return r("Niski odczyt demo", "Niski odczyt demo. Przejmij alert, aby pacjent zobaczył, że reagujesz." + left, .urgent) }
            if s.phase == .accepted && s.acceptedBy == role {
                return r("Prowadzisz sprawę", "Zapisz wynik kontaktu. Pozostało \(s.familySeconds ?? 0) s, potem sprawa wraca do kolejki.", .attention)
            }
            if s.phase == .accepted, let other = s.acceptedBy { return r("Sprawę prowadzi opiekun \(other.rawValue)", "Nie musisz przejmować alertu.", .calm) }
            if role == .caregiverA, s.lateA { return r("Spóźniony alert", "Alert dotarł z opóźnieniem. Sprawa nadal należy do B.", .calm) }
            if s.phase == .alert, role == .caregiverB { return r("Alert u opiekuna A", "Jeśli A nie przejmie alertu, trafi on do Ciebie." + left, .attention) }
            if s.phase == .backup, role == .caregiverA {
                return r("Alert przekazany do B", s.failedA != nil || s.timedA != nil ? "Nie zapisałeś kontaktu w czasie. Sprawa jest w kolejce B." : "Czas na przejęcie minął. Alert czeka na B.", .attention)
            }
            if s.safety?.isActive == true { return r("Pętla bezpieczeństwa", "Sprawa otwarta. Jeśli masz kontakt, zapisz go." + loopLine, .urgent) }
            return r("Sprawa otwarta", deskText(s), .open)
        case .desk:
            switch s.deskPhase {
            case .waiting: return r("Sprawa czeka na dyżur demo", "Opiekunowie nie potwierdzili kontaktu. Nikt z dyżuru jeszcze nie przejął sprawy. Czas na następny krok dyżuru: \(s.deskSeconds ?? 0) s.", .urgent)
            case .owned: return r("Prowadzisz sprawę", "Zapisz próbę kontaktu. Czas na następny krok dyżuru: \(s.deskSeconds ?? 0) s.", .attention)
            case .attempted: return r("Próba kontaktu zapisana", "Zapisz wynik. Czas na następny krok dyżuru: \(s.deskSeconds ?? 0) s.", .attention)
            case .noResult: return r("Brak wyniku od dyżuru demo", "Termin minął. Wynik zapisany teraz będzie oznaczony „po terminie”." + loopLine, .urgent)
            case .unattended: return r("Nikt nie przejął sprawy", "Termin na przejęcie minął." + loopLine, .urgent)
            case .unresolved: return r("Nie nawiązano kontaktu", "Sprawa pozostaje otwarta." + loopLine, .open)
            default: return r("Kolejka dyżuru jest pusta", "Sprawa jest u opiekunów: " + owner.lowercased() + ".", .calm)
            }
        }
    }

    static func deskText(_ s: CaseState) -> String {
        switch s.deskPhase {
        case .waiting: return "Opiekunowie nie potwierdzili kontaktu. Sprawa czeka na dyżur demo."
        case .owned, .attempted: return "Sprawę prowadzi dyżur demo. Kontakt nie jest potwierdzony."
        case .unresolved: return "Dyżur demo nie nawiązał kontaktu. Sprawa pozostaje otwarta."
        case .noResult: return "Dyżur demo nie podał wyniku w terminie. Sprawa pozostaje otwarta."
        case .unattended: return "Nikt z dyżuru nie przejął sprawy. Sprawa pozostaje otwarta."
        default: return "Brak potwierdzonego kontaktu. Sprawa pozostaje otwarta."
        }
    }
}
