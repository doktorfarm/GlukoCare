// Types of the GlukoCare demo case, ported from worker/index.js (DemoRow, LiveState). Times are milliseconds since
// 1970, as in the web demo, so both sides can be compared line by line. Fictional data only.

import Foundation

/// Milliseconds since 1970.
public typealias Millis = Int

/// Demo timings, copied from worker/index.js and lib/safety-loop.mjs. They are parameters of the show, not clinical rules.
public enum DemoParameters {
    /// The manual alert is raised this long after the start (DELAY).
    public static let alertDelay: Millis = 6400
    /// Time for caregiver A, then for caregiver B, to take the alert (DEMO_WINDOW).
    public static let caregiverWindow: Millis = 10000
    /// Time for the caregiver who took the alert to record a result (FAMILY_CONTACT_WINDOW).
    public static let familyContactWindow: Millis = 12000
    /// Time for each step of the demo desk (DESK_WINDOW).
    public static let deskWindow: Millis = 20000
    /// After this long without a new sample the last reading is old (STALE_AFTER).
    public static let staleAfter: Millis = 2000
    /// Time between synthetic samples (interval).
    public static let sampleInterval: Millis = 400
    /// Time between safety-loop rounds (SAFETY_REPEAT).
    public static let safetyRepeat: Millis = 15000
    /// Rounds kept in the answer: the first one and the latest ones (SAFETY_KEEP).
    public static let safetyKeep = 4
    /// How long the "no server on this device" demo lasts.
    public static let serverOutage: Millis = 8000
    /// The synthetic glucose stream in mg/dl (values).
    public static let values: [Int] = [109,108,106,103,100,98,95,92,89,85,82,78,74,70,66,62,59,57,56,55,55,56,57]
}

/// Who looks at the case. The web demo calls these views P, A, B and D.
public enum Role: String, CaseIterable, Codable, Sendable, Identifiable {
    case patient = "P"
    case caregiverA = "A"
    case caregiverB = "B"
    case desk = "D"

    public var id: String { rawValue }

    public var name: String {
        switch self {
        case .patient: return "Pacjent"
        case .caregiverA: return "Opiekun A"
        case .caregiverB: return "Opiekun B"
        case .desk: return "Dyżur demo"
        }
    }

    /// The name the case history uses for an actor (roleName in lib/safety-loop.mjs).
    public static func actorName(_ role: Role?) -> String {
        switch role {
        case .desk: return "Dyżur demo"
        case .caregiverA, .caregiverB: return "Opiekun " + role!.rawValue
        default: return "System"
        }
    }
}

public enum Scenario: String, CaseIterable, Codable, Sendable, Identifiable {
    case manual, quick, delivery, unknown
    case noContact = "no_contact"
    case desk
    case deskFail = "desk_fail"
    case sensorLoss = "sensor_loss"

    public var id: String { rawValue }

    /// Names as the patient view lists them (SCENARIO_NAMES in lib/case-report.mjs).
    public var name: String {
        switch self {
        case .manual: return "Tryb ręczny"
        case .quick: return "Szybka reakcja"
        case .delivery: return "Alert nie dotarł"
        case .noContact: return "Przejęty bez kontaktu"
        case .sensorLoss: return "Utrata danych z sensora"
        case .desk: return "Eskalacja do dyżuru"
        case .deskFail: return "Dyżur bez kontaktu"
        case .unknown: return "Brak potwierdzenia dostawy"
        }
    }
}

public enum Phase: String, Codable, Sendable {
    case idle, monitoring, alert, backup, accepted, contacted, unclaimed
    case sensorStale = "sensor_stale"
    case noContact = "no_contact"
}

public enum DeskPhase: String, Codable, Sendable {
    case waiting, owned, attempted, confirmed, unresolved, unattended
    case noResult = "no_result"
}

public enum DeskResult: String, Codable, Sendable { case confirmed, failed }

/// What the channel said about delivery to A in the scripted scenarios. Pending is not a receipt.
public enum Delivery: String, Codable, Sendable { case pending, failed, unknown }

/// The stored case: one row of the demo table in the web version.
public struct CaseRecord: Codable, Equatable, Sendable {
    public var run: String
    public var started: Millis
    public var scenario: Scenario
    public var received: Millis? = nil
    public var accepted: Millis? = nil
    public var acceptedBy: Role? = nil
    public var contacted: Millis? = nil
    public var failedA: Millis? = nil
    public var failedAAccepted: Millis? = nil
    public var failedB: Millis? = nil
    public var timedA: Millis? = nil
    public var timedB: Millis? = nil
    public var deskTaken: Millis? = nil
    public var deskAttempt: Millis? = nil
    public var deskResult: DeskResult? = nil
    public var deskEnded: Millis? = nil
    public var sensorLost: Millis? = nil
    public var safetyConfirmed: Millis? = nil
    public var safetyBy: Role? = nil

    public init(run: String, started: Millis, scenario: Scenario) {
        self.run = run
        self.started = started
        self.scenario = scenario
    }
}

public struct TimelineEntry: Equatable, Sendable {
    public let at: Millis
    public let offset: Millis
    public let actor: String
    public let label: String
}

public struct SafetyRound: Equatable, Sendable {
    public let n: Int
    public let at: Millis
    public let to: [String]
}

public struct SafetyLoop: Equatable, Sendable {
    public let since: Millis
    public let count: Int
    public let rounds: [SafetyRound]
    public let nextAt: Millis?
    public let nextSeconds: Int?
    public let closedAt: Millis?
    public let closedBy: String?
    public var isActive: Bool { closedAt == nil }
}

/// The state every view reads (LiveState in worker/env.d.ts).
public struct CaseState: Equatable, Sendable {
    public var now: Millis
    public var phase: Phase = .idle
    public var run: String? = nil
    public var scenario: Scenario? = nil
    public var started: Millis? = nil
    public var samples: [Int] = []
    public var sampleObservedAt: Millis? = nil
    public var totalSamples = DemoParameters.values.count

    public var alertAt: Millis? = nil
    public var received: Millis? = nil
    public var accepted: Millis? = nil
    public var acceptedBy: Role? = nil
    public var contacted: Millis? = nil
    public var target: Role? = nil
    public var backupAt: Millis? = nil
    public var failedA: Millis? = nil
    public var firstAccepted: Millis? = nil
    public var failedB: Millis? = nil
    public var timedA: Millis? = nil
    public var timedB: Millis? = nil
    public var secondsLeft: Int? = nil
    public var familySeconds: Int? = nil

    public var sensorLost: Millis? = nil
    public var sensorStale = false

    public var deskPhase: DeskPhase? = nil
    public var deskStart: Millis? = nil
    public var deskTaken: Millis? = nil
    public var deskAttempt: Millis? = nil
    public var deskEnded: Millis? = nil
    public var deskDeadline: Millis? = nil
    public var deskMissed: Millis? = nil
    public var deskLate = false
    public var deskSeconds: Int? = nil

    public var safetyConfirmed: Millis? = nil
    public var safetyBy: Role? = nil
    public var safety: SafetyLoop? = nil

    // Scripted scenarios only.
    public var timeline: [TimelineEntry]? = nil
    public var scenarioComplete = false
    public var deliveryA: Delivery? = nil
    public var lateA = false

    public init(now: Millis) { self.now = now }

    /// The latest synthetic reading, if any.
    public var lastReading: Int? { samples.last }

    /// The reading counts as current only while new samples arrive. A lost sensor keeps its last value, marked old.
    public var readingIsStale: Bool { sensorStale }
}

public enum CaseAction: String, CaseIterable, Sendable {
    case sensorLoss = "sensor-loss"
    case accept
    case contact
    case failedContact = "failed-contact"
    case deskAccept = "desk-accept"
    case deskAttempt = "desk-attempt"
    case deskConfirm = "desk-confirm"
    case deskFail = "desk-fail"
    case safetyConfirm = "safety-confirm"

    /// Button text, as in the web demo.
    public var title: String {
        switch self {
        case .sensorLoss: return "Symuluj utratę sensora"
        case .accept: return "Przejmij alert"
        case .contact: return "Potwierdź kontakt demo"
        case .failedContact: return "Nie nawiązano kontaktu"
        case .deskAccept: return "Przejmij sprawę"
        case .deskAttempt: return "Zapisz próbę kontaktu"
        case .deskConfirm: return "Kontakt potwierdzony"
        case .deskFail: return "Brak kontaktu"
        case .safetyConfirm: return "Potwierdzam kontakt (pętla bezpieczeństwa)"
        }
    }
}

/// A refused step. `stale` answers 409 in the web version: the case moved on, so a late or repeated step changes nothing.
public enum CaseError: Error, Equatable, Sendable {
    case stale(String)
    case forbidden(String)
    case offline(String)

    public var message: String {
        switch self {
        case .stale(let m), .forbidden(let m), .offline(let m): return m
        }
    }
}
