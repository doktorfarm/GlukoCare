// The demo case on the device: the same rules as caseState, advanced() and the POST /api/<action> handler in
// worker/index.js. Every step checks the run and the state it was meant for, so a late or repeated step (a message that
// arrives after someone else took the case) is refused and never resets the owner. Times are demo parameters.

import Foundation

public enum CaseEngine {
    private typealias P = DemoParameters

    /// A new run of the given scenario, starting now.
    public static func start(_ scenario: Scenario, now: Millis, run: String = UUID().uuidString.lowercased()) -> CaseRecord {
        CaseRecord(run: run, started: now, scenario: scenario)
    }

    /// The stored case after the steps the server takes on its own when it is read: the manual alert raised at
    /// started+DELAY (unless the sensor was lost before), and a caregiver's take-over that ran out of time.
    public static func advanced(_ record: CaseRecord?, now: Millis) -> CaseRecord? {
        guard var row = record, row.scenario == .manual else { return record }
        if row.received == nil, row.sensorLost == nil, now >= row.started + P.alertDelay {
            row.received = row.started + P.alertDelay
        }
        if let accepted = row.accepted, row.contacted == nil, row.failedB == nil, row.timedB == nil,
           now >= accepted + P.familyContactWindow {
            let expiry = accepted + P.familyContactWindow
            if (row.acceptedBy ?? .caregiverA) == .caregiverA {
                row.timedA = expiry
                row.failedAAccepted = accepted
                row.accepted = nil
                row.acceptedBy = nil
            } else {
                row.timedB = expiry
            }
        }
        return row
    }

    /// The state every view reads, with the safety loop (stateOf in worker/index.js).
    public static func state(_ record: CaseRecord?, now: Millis) -> CaseState {
        var state = caseState(advanced(record, now: now), now: now)
        state.safety = SafetyLoopRules.loop(state, now: now)
        return state
    }

    private static func ceilSeconds(_ ms: Millis) -> Int { max(0, Int((Double(ms) / 1000).rounded(.up))) }

    static func caseState(_ record: CaseRecord?, now: Millis) -> CaseState {
        var s = CaseState(now: now)
        guard let row = record else { return s }
        let values = P.values
        let lostIndex = row.sensorLost.map { ($0 - row.started) / P.sampleInterval } ?? values.count - 1
        let since = max(0, now - row.started)
        let index = max(0, min(values.count - 1, lostIndex, since / P.sampleInterval))
        if row.scenario != .manual { return Scripts.state(row, now: now, since: since, index: index) }

        s.run = row.run
        s.scenario = row.scenario
        s.started = row.started
        s.samples = Array(values[0...index])
        s.sampleObservedAt = row.started + index * P.sampleInterval

        let backupStarts: Millis? = row.received == nil ? nil : (row.failedA ?? row.timedA ?? row.received! + P.caregiverWindow)
        let acceptedBy: Role? = row.accepted == nil ? nil : (row.acceptedBy ?? .caregiverA)
        var target: Role? = nil
        if let bs = backupStarts, acceptedBy == nil, row.failedB == nil {
            target = now < bs ? .caregiverA : now < bs + P.caregiverWindow ? .caregiverB : nil
        }
        let sensorStale = row.sensorLost.map { now >= $0 + P.staleAfter } ?? false
        let phase: Phase
        if row.received == nil && sensorStale { phase = .sensorStale }
        else if row.contacted != nil { phase = .contacted }
        else if row.failedB != nil || row.timedB != nil { phase = .noContact }
        else if acceptedBy != nil { phase = .accepted }
        else if backupStarts == nil { phase = .monitoring }
        else if target == .caregiverA { phase = .alert }
        else if target == .caregiverB { phase = .backup }
        else if row.failedA != nil || row.timedA != nil { phase = .noContact }
        else { phase = .unclaimed }

        var backupAt: Millis? = nil
        if let bs = backupStarts, now >= bs, acceptedBy != .caregiverA { backupAt = bs }
        var deskStart: Millis? = nil
        if phase == .noContact || phase == .unclaimed {
            deskStart = row.failedB ?? row.timedB ?? (backupStarts! + P.caregiverWindow)
        }
        let deskDeadline = deskStart.map { (row.deskAttempt ?? row.deskTaken ?? $0) + P.deskWindow }
        var deskPhase: DeskPhase? = nil
        if let deadline = deskDeadline {
            if row.deskResult == .confirmed { deskPhase = .confirmed }
            else if row.deskResult == .failed { deskPhase = .unresolved }
            else if row.deskTaken == nil { deskPhase = now < deadline ? .waiting : .unattended }
            else if now >= deadline { deskPhase = .noResult }
            else { deskPhase = row.deskAttempt == nil ? .owned : .attempted }
        }
        let deskLate: Bool = {
            guard let ended = row.deskEnded, let attempt = row.deskAttempt else { return false }
            return ended >= attempt + P.deskWindow
        }()

        s.phase = phase
        s.alertAt = row.received == nil ? nil : row.started + P.alertDelay
        s.received = row.received
        s.accepted = row.accepted
        s.acceptedBy = acceptedBy
        s.contacted = row.contacted
        s.target = target
        s.backupAt = backupAt
        s.failedA = row.failedA
        s.firstAccepted = row.failedAAccepted
        s.failedB = row.failedB
        s.timedA = row.timedA
        s.timedB = row.timedB
        if let t = target, let bs = backupStarts {
            s.secondsLeft = ceilSeconds(bs + (t == .caregiverA ? 0 : P.caregiverWindow) - now)
        }
        if phase == .accepted, let accepted = row.accepted {
            s.familySeconds = ceilSeconds(accepted + P.familyContactWindow - now)
        }
        s.sensorLost = row.sensorLost
        s.sensorStale = sensorStale
        s.deskPhase = deskPhase
        s.deskStart = deskStart
        s.deskTaken = row.deskTaken
        s.deskAttempt = row.deskAttempt
        s.deskEnded = row.deskEnded
        s.deskDeadline = deskDeadline
        s.deskLate = deskLate
        s.deskMissed = (deskPhase == .noResult || deskLate) ? deskDeadline : nil
        if let dp = deskPhase, [.waiting, .owned, .attempted].contains(dp), let deadline = deskDeadline {
            s.deskSeconds = ceilSeconds(deadline - now)
        }
        s.safetyConfirmed = row.safetyConfirmed
        s.safetyBy = row.safetyBy
        return s
    }

    /// The steps this role may take now: only the next allowed one, the same gates the server checks.
    public static func allowedActions(_ s: CaseState, role: Role) -> [CaseAction] {
        guard s.scenario == .manual, let started = s.started else { return [] }
        var out: [CaseAction] = []
        switch role {
        case .patient:
            if s.received == nil, s.sensorLost == nil, s.now < started + P.alertDelay { out.append(.sensorLoss) }
        case .caregiverA, .caregiverB:
            if s.target == role { out.append(.accept) }
            if s.phase == .accepted, s.acceptedBy == role, (s.familySeconds ?? 0) > 0 { out += [.contact, .failedContact] }
        case .desk:
            switch s.deskPhase {
            case .waiting: out.append(.deskAccept)
            case .owned: out.append(.deskAttempt)
            case .attempted: out += [.deskConfirm, .deskFail]
            case .noResult where s.deskAttempt != nil: out += [.deskConfirm, .deskFail]
            default: break
            }
        }
        if role != .patient, let loop = s.safety, loop.isActive { out.append(.safetyConfirm) }
        return out
    }

    private static let changed = CaseError.stale("Stan już się zmienił lub krok nie jest dostępny.")

    /// One step sent by a view. `run` is the run the view saw: a step for an older run is refused.
    /// Returns the stored case after the step; throws without changing anything when the step no longer fits.
    public static func perform(_ action: CaseAction, role: Role, run: String, record: CaseRecord?, now: Millis) throws -> CaseRecord {
        guard var row = advanced(record, now: now), row.run == run, row.scenario == .manual else { throw changed }
        let s = state(row, now: now)
        switch action {
        case .sensorLoss:
            guard role == .patient else { throw CaseError.forbidden("Utratę sensora symuluje widok pacjenta.") }
            guard row.received == nil, row.sensorLost == nil, now < row.started + P.alertDelay else { throw changed }
            row.sensorLost = now

        case .safetyConfirm:
            guard role != .patient else { throw CaseError.forbidden("Kontakt w pętli bezpieczeństwa zapisuje opiekun A, B albo dyżur.") }
            guard let loop = s.safety, loop.isActive else { throw CaseError.stale("Pętla bezpieczeństwa nie jest aktywna.") }
            guard row.safetyConfirmed == nil else { throw changed }
            row.safetyConfirmed = now
            row.safetyBy = role

        case .deskAccept, .deskAttempt, .deskConfirm, .deskFail:
            guard role == .desk else { throw CaseError.forbidden("Przełącz na fikcyjny Dyżur.") }
            let gate: DeskPhase = action == .deskAccept ? .waiting : action == .deskAttempt ? .owned : .attempted
            let lateResult = (action == .deskConfirm || action == .deskFail) && s.deskPhase == .noResult && row.deskAttempt != nil
            guard s.deskPhase == gate || lateResult else { throw CaseError.stale("Ten krok nie jest już dostępny.") }
            guard row.contacted == nil, row.deskResult == nil else { throw changed }
            switch action {
            case .deskAccept:
                guard row.deskTaken == nil else { throw changed }
                row.deskTaken = now
            case .deskAttempt:
                guard row.deskTaken != nil, row.deskAttempt == nil else { throw changed }
                row.deskAttempt = now
            default:
                guard row.deskAttempt != nil else { throw changed }
                row.deskEnded = now
                row.deskResult = action == .deskConfirm ? .confirmed : .failed
            }

        case .accept:
            guard role == .caregiverA || role == .caregiverB else { throw CaseError.forbidden("Wybierz widok opiekuna A lub B.") }
            guard s.target == role else { throw CaseError.stale("Ten opiekun nie jest już wskazany.") }
            guard row.accepted == nil, row.deskTaken == nil, row.timedB == nil, row.failedB == nil else { throw changed }
            row.accepted = now
            row.acceptedBy = role

        case .contact, .failedContact:
            guard role == .caregiverA || role == .caregiverB else { throw CaseError.forbidden("Wybierz widok opiekuna A lub B.") }
            guard let accepted = row.accepted, row.contacted == nil, row.failedB == nil, row.timedB == nil,
                  now - accepted < P.familyContactWindow, (row.acceptedBy ?? .caregiverA) == role else { throw changed }
            if action == .contact {
                row.contacted = now
            } else if role == .caregiverA {
                row.failedA = now
                row.failedAAccepted = accepted
                row.accepted = nil
                row.acceptedBy = nil
            } else {
                row.failedB = now
            }
        }
        return row
    }
}
