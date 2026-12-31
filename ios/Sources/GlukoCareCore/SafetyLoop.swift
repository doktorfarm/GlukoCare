// Safety loop ("pętla bezpieczeństwa"), ported from lib/safety-loop.mjs. An open case that nobody is working on is
// raised again, round after round, until someone confirms contact. Computed from stored times when the state is read.
// Nothing is sent: a round is a line in the state, never an SMS, a push or a report to emergency services. The loop
// never closes the case by itself, and a confirmed contact is not proof that help was given.

import Foundation

public enum SafetyLoopRules {
    static let first = ["Opiekun A", "Opiekun B", "Dyżur demo"]
    static let later = first + ["Nadzór dyżuru demo"]

    public static func recipients(_ n: Int) -> [String] { n == 1 ? first : later }

    /// When the case became open with nobody working on it, or nil while someone still has a step to take.
    public static func openSince(_ v: CaseState) -> Millis? {
        switch v.deskPhase {
        case .unattended, .noResult: return v.deskDeadline
        case .unresolved: return v.deskMissed ?? v.deskEnded
        case .confirmed where v.deskMissed != nil: return v.deskMissed
        default: return nil
        }
    }

    public static func loop(_ v: CaseState, now: Millis) -> SafetyLoop? {
        guard let since = openSince(v), now >= since else { return nil }
        let closedAt = v.safetyConfirmed ?? (v.deskPhase == .confirmed ? v.deskEnded : nil)
        let closedBy: String? = v.safetyConfirmed != nil ? Role.actorName(v.safetyBy) : closedAt != nil ? "Dyżur demo" : nil
        let end = closedAt ?? now
        let repeatMs = DemoParameters.safetyRepeat
        let count = end < since ? 0 : (end - since) / repeatMs + 1
        let keepN = DemoParameters.safetyKeep
        let keep: [Int] = count <= keepN ? Array(stride(from: 1, through: max(count, 0), by: 1)).filter { $0 >= 1 }
            : [1] + (0..<(keepN - 1)).map { count - keepN + 2 + $0 }
        let rounds = keep.map { SafetyRound(n: $0, at: since + ($0 - 1) * repeatMs, to: recipients($0)) }
        let nextAt: Millis? = closedAt == nil ? since + count * repeatMs : nil
        let nextSeconds = nextAt.map { max(0, Int((Double($0 - now) / 1000).rounded(.up))) }
        return SafetyLoop(since: since, count: count, rounds: rounds, nextAt: nextAt, nextSeconds: nextSeconds,
                          closedAt: closedAt, closedBy: closedBy)
    }

    /// One line for the status card.
    public static func line(_ s: SafetyLoop) -> String {
        if s.closedAt != nil {
            return "Pętla bezpieczeństwa zatrzymana: kontakt potwierdził \(s.closedBy ?? "System") po \(s.count) \(s.count == 1 ? "rundzie" : "rundach"). To nie jest potwierdzenie udzielenia pomocy."
        }
        return "Pętla bezpieczeństwa: runda \(s.count), następna za \(s.nextSeconds ?? 0) s. Powiadamia: \(recipients(s.count + 1).joined(separator: ", ")) (symulacja, nic nie jest wysyłane)."
    }
}
