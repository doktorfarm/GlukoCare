// "No server on this device" demo, as in the web views: on one device, readings, steps and answers stop arriving as if
// the network were down, while the simulated server and the other devices go on. The last reading stays, labelled as
// possibly old with the time of the last answer from the server, and it is said plainly that this is a lost
// connection, not lost sensor data. Steps are disabled, and an answer that arrives during the outage is not shown.
// Afterwards the device shows what the server decided in the meantime. 8 s is a demo parameter.

import Foundation

public struct DeviceLink: Equatable, Sendable {
    public private(set) var outageStart: Millis? = nil
    public private(set) var outageUntil: Millis? = nil
    /// The last state this device received from the server, and when.
    public private(set) var lastState: CaseState? = nil
    public private(set) var lastAnswerAt: Millis? = nil

    public init() {}

    public func isOffline(now: Millis) -> Bool { outageUntil.map { now < $0 } ?? false }

    public mutating func startOutage(now: Millis, length: Millis = DemoParameters.serverOutage) {
        outageStart = now
        outageUntil = now + length
    }

    /// "Przywróć połączenie z serwerem": ends the outage now.
    public mutating func restore(now: Millis) { if isOffline(now: now) { outageUntil = now } }

    /// What the device shows now. While offline it keeps the last answer; otherwise it takes the server's state.
    public mutating func receive(_ server: CaseState, now: Millis) -> DeviceView {
        if isOffline(now: now) {
            return DeviceView(state: lastState ?? CaseState(now: now), offline: true, lastAnswerAt: lastAnswerAt)
        }
        lastState = server
        lastAnswerAt = now
        return DeviceView(state: server, offline: false, lastAnswerAt: now)
    }

    /// Whether the answer to a step sent at `sentAt` may be shown when it arrives at `now`. Not during an outage, and
    /// not if an outage began after the step was sent: the device reads the server again instead of trusting it.
    public func accepts(answerTo sentAt: Millis, arrivingAt now: Millis) -> Bool {
        if isOffline(now: now) { return false }
        if let start = outageStart, sentAt < start, now >= start { return false }
        return true
    }
}

public struct DeviceView: Equatable, Sendable {
    public let state: CaseState
    public let offline: Bool
    public let lastAnswerAt: Millis?

    public init(state: CaseState, offline: Bool, lastAnswerAt: Millis?) {
        self.state = state
        self.offline = offline
        self.lastAnswerAt = lastAnswerAt
    }

    /// The label of the reading on this device.
    public var readingLabel: String {
        if offline { return "Ostatni odczyt z serwera (może być nieaktualny)" }
        return state.readingIsStale ? "Ostatni odczyt (nieaktualny)" : "Ostatni odczyt"
    }

    public var offlineNote: String? {
        offline ? "Brak połączenia z serwerem na tym urządzeniu. To nie jest utrata danych z sensora. Widoczne dane mogą być nieaktualne. Ponawiam połączenie." : nil
    }
}
