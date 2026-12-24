// Cases from CLAUDE.md: delivery, take-over and contact stay separate; contact is not help; without contact or result
// the case stays open; a late message never resets the owner; an old reading differs from a fresh one; a lost server
// differs from a lost sensor. Times are demo parameters.

import XCTest
@testable import GlukoCareCore

final class CaseEngineTests: XCTestCase {
    typealias P = DemoParameters
    let t0: Millis = 1_800_000_000_000
    let run = "11111111-2222-3333-4444-555555555555"

    func manual() -> CaseRecord { CaseEngine.start(.manual, now: t0, run: run) }
    func state(_ r: CaseRecord?, at ms: Millis) -> CaseState { CaseEngine.state(r, now: t0 + ms) }
    func act(_ a: CaseAction, _ role: Role, _ r: CaseRecord, at ms: Millis, run: String? = nil) throws -> CaseRecord {
        try CaseEngine.perform(a, role: role, run: run ?? self.run, record: r, now: t0 + ms)
    }

    func testIdleAndMonitoring() {
        XCTAssertEqual(state(nil, at: 0).phase, .idle)
        let s = state(manual(), at: 1000)
        XCTAssertEqual(s.phase, .monitoring)
        XCTAssertNil(s.received)
        XCTAssertEqual(s.samples, Array(P.values[0...2]))
    }

    func testAlertGoesToAThenBThenDesk() {
        let r = manual()
        let a = state(r, at: P.alertDelay)
        XCTAssertEqual(a.phase, .alert)
        XCTAssertEqual(a.target, .caregiverA)
        XCTAssertEqual(a.secondsLeft, 10)
        let b = state(r, at: P.alertDelay + P.caregiverWindow)
        XCTAssertEqual(b.phase, .backup)
        XCTAssertEqual(b.target, .caregiverB)
        XCTAssertEqual(b.backupAt, t0 + P.alertDelay + P.caregiverWindow)
        let open = state(r, at: P.alertDelay + 2 * P.caregiverWindow)
        XCTAssertEqual(open.phase, .unclaimed)
        XCTAssertEqual(open.deskPhase, .waiting)
        XCTAssertEqual(CaseReporter.report(open).state, .open)
    }

    func testOnlyTheNextAllowedStepPerRole() {
        let r = manual()
        XCTAssertEqual(CaseEngine.allowedActions(state(r, at: 1000), role: .patient), [.sensorLoss])
        let s = state(r, at: P.alertDelay + 100)
        XCTAssertEqual(CaseEngine.allowedActions(s, role: .patient), [])
        XCTAssertEqual(CaseEngine.allowedActions(s, role: .caregiverA), [.accept])
        XCTAssertEqual(CaseEngine.allowedActions(s, role: .caregiverB), [])
        XCTAssertEqual(CaseEngine.allowedActions(s, role: .desk), [])
    }

    func testAcceptThenContactClosesButIsNotHelp() throws {
        var r = try act(.accept, .caregiverA, manual(), at: 7000)
        let accepted = state(r, at: 7100)
        XCTAssertEqual(accepted.phase, .accepted)
        XCTAssertEqual(CaseReporter.report(accepted).state, .open, "a take-over alone keeps the case open")
        r = try act(.contact, .caregiverA, r, at: 9000)
        let done = state(r, at: 9100)
        XCTAssertEqual(done.phase, .contacted)
        let report = CaseReporter.report(done)
        XCTAssertEqual(report.state, .closed)
        XCTAssertTrue(report.status.contains("To nie jest potwierdzenie udzielenia pomocy."))
        XCTAssertTrue(report.rows.contains { $0.text.hasPrefix("Potwierdza kontakt. To nie jest potwierdzenie udzielenia pomocy.") })
        XCTAssertTrue(RoleStatusRules.status(done, role: .patient).detail.contains("To nie jest potwierdzenie udzielenia pomocy."))
    }

    func testLateAcceptFromADoesNotTakeTheCaseFromB() throws {
        var r = manual()
        let bAt = P.alertDelay + P.caregiverWindow + 500
        r = try act(.accept, .caregiverB, r, at: bAt)
        // A's tap arrives late, after B took the alert.
        XCTAssertThrowsError(try act(.accept, .caregiverA, r, at: bAt + 300)) { e in
            XCTAssertEqual(e as? CaseError, .stale("Ten opiekun nie jest już wskazany."))
        }
        // A's repeated tap for the earlier moment changes nothing either.
        XCTAssertThrowsError(try act(.accept, .caregiverA, r, at: bAt + 300))
        XCTAssertEqual(state(r, at: bAt + 400).acceptedBy, .caregiverB)
    }

    func testRepeatedAcceptIsRefused() throws {
        let r = try act(.accept, .caregiverA, manual(), at: 7000)
        XCTAssertThrowsError(try act(.accept, .caregiverA, r, at: 7100))
    }

    func testStepForAnOlderRunIsRefusedAndKeepsTheNewRun() throws {
        let old = try act(.accept, .caregiverA, manual(), at: 7000)
        let fresh = CaseEngine.start(.manual, now: t0 + 20000, run: "99999999-2222-3333-4444-555555555555")
        // A late "contact" for the old run reaches the server after a new run started.
        XCTAssertThrowsError(try CaseEngine.perform(.contact, role: .caregiverA, run: old.run, record: fresh, now: t0 + 21000)) { e in
            XCTAssertEqual(e as? CaseError, .stale("Stan już się zmienił lub krok nie jest dostępny."))
        }
        XCTAssertEqual(CaseEngine.state(fresh, now: t0 + 21000).phase, .monitoring)
    }

    func testNoResultFromAInTimeSendsTheAlertToB() throws {
        let r = try act(.accept, .caregiverA, manual(), at: 7000)
        let expiry = 7000 + P.familyContactWindow
        let s = state(r, at: expiry + 100)
        XCTAssertEqual(s.phase, .backup)
        XCTAssertEqual(s.timedA, t0 + expiry)
        XCTAssertEqual(s.target, .caregiverB)
        XCTAssertTrue(CaseReporter.report(s).rows.contains { $0.text == "Opiekun A: brak wyniku w terminie" })
        // A's contact arriving after the deadline is refused; the case stays with the queue of B.
        XCTAssertThrowsError(try act(.contact, .caregiverA, r, at: expiry + 200))
    }

    func testNoContactFromBothGoesToDeskAndStaysOpen() throws {
        var r = try act(.accept, .caregiverA, manual(), at: 7000)
        r = try act(.failedContact, .caregiverA, r, at: 8000)
        XCTAssertEqual(state(r, at: 8100).target, .caregiverB)
        r = try act(.accept, .caregiverB, r, at: 9000)
        r = try act(.failedContact, .caregiverB, r, at: 10000)
        let s = state(r, at: 10100)
        XCTAssertEqual(s.phase, .noContact)
        XCTAssertEqual(s.deskPhase, .waiting)
        let report = CaseReporter.report(s)
        XCTAssertEqual(report.state, .open)
        XCTAssertTrue(report.rows.contains { $0.actor == "Opiekun A" && $0.text == "Przejmuje alert" }, "A's take-over stays its own step")
        XCTAssertEqual(CaseEngine.allowedActions(s, role: .desk), [.deskAccept])
    }

    func deskCase() throws -> CaseRecord {
        var r = try act(.accept, .caregiverA, manual(), at: 7000)
        r = try act(.failedContact, .caregiverA, r, at: 8000)
        r = try act(.accept, .caregiverB, r, at: 9000)
        return try act(.failedContact, .caregiverB, r, at: 10000)
    }

    func testDeskStepsInOrderAndOutOfOrderRefused() throws {
        var r = try deskCase()
        XCTAssertThrowsError(try act(.deskAttempt, .desk, r, at: 10500)) { e in
            XCTAssertEqual(e as? CaseError, .stale("Ten krok nie jest już dostępny."))
        }
        XCTAssertThrowsError(try act(.deskAccept, .caregiverA, r, at: 10500)) { e in
            XCTAssertEqual(e as? CaseError, .forbidden("Przełącz na fikcyjny Dyżur."))
        }
        r = try act(.deskAccept, .desk, r, at: 11000)
        XCTAssertEqual(state(r, at: 11100).deskPhase, .owned)
        r = try act(.deskAttempt, .desk, r, at: 12000)
        XCTAssertEqual(CaseReporter.report(state(r, at: 12100)).state, .open, "an attempt is not a contact")
        r = try act(.deskConfirm, .desk, r, at: 13000)
        let s = state(r, at: 13100)
        XCTAssertEqual(s.deskPhase, .confirmed)
        XCTAssertNil(s.safety)
        XCTAssertEqual(CaseReporter.report(s).state, .closed)
    }

    func testDeskFailureKeepsCaseOpenAndSafetyLoopRuns() throws {
        var r = try deskCase()
        r = try act(.deskAccept, .desk, r, at: 11000)
        r = try act(.deskAttempt, .desk, r, at: 12000)
        r = try act(.deskFail, .desk, r, at: 13000)
        let s = state(r, at: 13000 + 2 * P.safetyRepeat + 100)
        XCTAssertEqual(s.deskPhase, .unresolved)
        XCTAssertEqual(s.safety?.count, 3)
        XCTAssertEqual(s.safety?.rounds.last?.to.last, "Nadzór dyżuru demo")
        XCTAssertEqual(CaseReporter.report(s).state, .open)
        XCTAssertTrue(CaseEngine.allowedActions(s, role: .caregiverB).contains(.safetyConfirm))
        // Confirming contact stops the loop and closes the flow, still without claiming help.
        r = try act(.safetyConfirm, .caregiverB, r, at: 13000 + 2 * P.safetyRepeat + 200)
        let closed = state(r, at: 13000 + 5 * P.safetyRepeat)
        XCTAssertEqual(closed.safety?.closedBy, "Opiekun B")
        XCTAssertEqual(closed.safety?.count, 3, "no rounds after the loop stopped")
        let report = CaseReporter.report(closed)
        XCTAssertEqual(report.state, .closed)
        XCTAssertTrue(report.status.contains("To nie jest potwierdzenie udzielenia pomocy."))
        XCTAssertThrowsError(try act(.safetyConfirm, .desk, r, at: 13000 + 5 * P.safetyRepeat))
    }

    func testUnattendedDeskStartsTheLoopWithoutAnyTab() throws {
        let r = try deskCase()
        // Nobody looked at the case: the loop is computed from stored times when it is read.
        let s = state(r, at: 10000 + P.deskWindow + 4 * P.safetyRepeat + 1)
        XCTAssertEqual(s.deskPhase, .unattended)
        XCTAssertEqual(s.safety?.count, 5)
        XCTAssertEqual(s.safety?.rounds.map(\.n), [1, 3, 4, 5])
        let report = CaseReporter.report(s)
        XCTAssertTrue(report.rows.contains { $0.text.hasPrefix("Pominięto w wydruku 1 rund") })
    }

    func testLateDeskResultIsMarkedLate() throws {
        var r = try deskCase()
        r = try act(.deskAccept, .desk, r, at: 11000)
        r = try act(.deskAttempt, .desk, r, at: 12000)
        let late = 12000 + P.deskWindow + 500
        XCTAssertEqual(state(r, at: late).deskPhase, .noResult)
        r = try act(.deskConfirm, .desk, r, at: late)
        let s = state(r, at: late + 100)
        XCTAssertTrue(s.deskLate)
        XCTAssertNotNil(s.deskMissed)
        let rows = CaseReporter.report(s).rows
        XCTAssertTrue(rows.contains { $0.text == "Dyżur demo: brak wyniku w terminie" })
        XCTAssertTrue(rows.contains { $0.text.hasSuffix("(po terminie)") })
    }

    func testSensorLossMakesTheReadingOldAndNoAlert() throws {
        let r = try act(.sensorLoss, .patient, manual(), at: 2000)
        let waiting = state(r, at: 3000)
        XCTAssertFalse(waiting.readingIsStale, "a short gap is not yet an old reading")
        XCTAssertEqual(RoleStatusRules.status(waiting, role: .patient).title, "Brak nowej próbki")
        let s = state(r, at: 2000 + P.staleAfter)
        XCTAssertTrue(s.readingIsStale)
        XCTAssertEqual(s.phase, .sensorStale)
        let later = state(r, at: 30000)
        XCTAssertNil(later.received, "no alert from an old reading")
        XCTAssertEqual(later.samples.count, 6, "the trend stops at the last sample")
        XCTAssertEqual(CaseReporter.report(later).state, .none)
        XCTAssertThrowsError(try act(.sensorLoss, .caregiverA, manual(), at: 1000))
        XCTAssertThrowsError(try act(.sensorLoss, .patient, manual(), at: P.alertDelay), "after the alert the sensor cannot be lost in the demo")
    }

    func testServerLossOnOneDeviceIsNotSensorLossAndShowsTheServerAfter() throws {
        var link = DeviceLink()
        var r = manual()
        let before = link.receive(state(r, at: P.alertDelay + 100), now: t0 + P.alertDelay + 100)
        XCTAssertFalse(before.offline)
        link.startOutage(now: t0 + P.alertDelay + 200)
        // Meanwhile B takes the alert on another device.
        r = try act(.accept, .caregiverB, r, at: P.alertDelay + P.caregiverWindow + 100)
        let during = link.receive(state(r, at: P.alertDelay + 3000), now: t0 + P.alertDelay + 3000)
        XCTAssertTrue(during.offline)
        XCTAssertEqual(during.state.phase, .alert, "the device keeps the last answer")
        XCTAssertEqual(during.readingLabel, "Ostatni odczyt z serwera (może być nieaktualny)")
        XCTAssertTrue(during.offlineNote!.contains("To nie jest utrata danych z sensora."))
        XCTAssertFalse(during.state.readingIsStale, "a lost connection is not a lost sensor")
        XCTAssertEqual(during.lastAnswerAt, t0 + P.alertDelay + 100)
        XCTAssertFalse(link.accepts(answerTo: t0 + P.alertDelay + 150, arrivingAt: t0 + P.alertDelay + 3000))
        let after = link.receive(state(r, at: P.alertDelay + P.caregiverWindow + 200), now: t0 + P.alertDelay + P.caregiverWindow + 200)
        XCTAssertFalse(after.offline)
        XCTAssertEqual(after.state.acceptedBy, .caregiverB, "after the outage the device shows what the server decided")
        XCTAssertFalse(link.accepts(answerTo: t0 + P.alertDelay + 150, arrivingAt: t0 + P.alertDelay + P.caregiverWindow + 200),
                       "an answer sent before the outage is not shown after it")
    }

    func testRestoreEndsTheOutageEarly() {
        var link = DeviceLink()
        link.startOutage(now: t0)
        XCTAssertTrue(link.isOffline(now: t0 + 1000))
        link.restore(now: t0 + 1000)
        XCTAssertFalse(link.isOffline(now: t0 + 1000))
    }
}

final class ScriptedScenarioTests: XCTestCase {
    let t0: Millis = 1_800_000_000_000

    func testDeliveryPendingIsNotFailureAndLateAKeepsOwnerB() {
        let r = CaseEngine.start(.delivery, now: t0, run: "r")
        let pending = CaseEngine.state(r, now: t0 + 6500)
        XCTAssertEqual(pending.deliveryA, .pending)
        XCTAssertEqual(pending.phase, .alert)
        let failed = CaseEngine.state(r, now: t0 + 7800)
        XCTAssertEqual(failed.deliveryA, .failed)
        let late = CaseEngine.state(r, now: t0 + 13000)
        XCTAssertTrue(late.lateA)
        XCTAssertEqual(late.acceptedBy, .caregiverB)
        XCTAssertEqual(RoleStatusRules.status(late, role: .caregiverA).detail, "Nie musisz przejmować alertu.")
        XCTAssertEqual(CaseReporter.report(late).state, .open)
    }

    func testUnknownDeliveryIsNotAReceipt() {
        let s = CaseEngine.state(CaseEngine.start(.unknown, now: t0, run: "r"), now: t0 + 6500)
        XCTAssertEqual(RoleStatusRules.status(s, role: .patient).detail, "Kanał przyjął alert dla A do wysłania. To nie jest potwierdzenie odbioru.")
    }

    func testDeskFailScenarioEndsOpenWithSafetyLoop() {
        let s = CaseEngine.state(CaseEngine.start(.deskFail, now: t0, run: "r"), now: t0 + 30000)
        XCTAssertTrue(s.scenarioComplete)
        XCTAssertEqual(s.deskPhase, .unresolved)
        XCTAssertNotNil(s.safety)
        XCTAssertEqual(CaseReporter.report(s).state, .open)
    }

    func testSensorLossScenarioStopsTrend() {
        let s = CaseEngine.state(CaseEngine.start(.sensorLoss, now: t0, run: "r"), now: t0 + 9000)
        XCTAssertEqual(s.samples.count, 8)
        XCTAssertTrue(s.readingIsStale)
        XCTAssertNil(s.received)
    }

    func testScriptedRunsTakeNoSteps() {
        let r = CaseEngine.start(.quick, now: t0, run: "r")
        XCTAssertEqual(CaseEngine.allowedActions(CaseEngine.state(r, now: t0 + 7000), role: .caregiverA), [])
        XCTAssertThrowsError(try CaseEngine.perform(.accept, role: .caregiverA, run: "r", record: r, now: t0 + 7000))
    }

    func testEveryScenarioHasATimelineThatEndsAsTheWebCatalog() {
        let ends: [Scenario: Millis] = [.quick: 11300, .delivery: 15400, .unknown: 15400, .noContact: 16100, .desk: 24100, .deskFail: 24100, .sensorLoss: 4800]
        for (scenario, end) in ends {
            let s = CaseEngine.state(CaseEngine.start(scenario, now: t0, run: "r"), now: t0 + end)
            XCTAssertTrue(s.scenarioComplete, scenario.rawValue)
            XCTAssertEqual(s.timeline?.last?.offset, end, scenario.rawValue)
        }
    }
}
