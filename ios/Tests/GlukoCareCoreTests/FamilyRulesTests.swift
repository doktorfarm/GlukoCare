// One app, two family roles (2026-12-29): the child's phone and the parent's phone read the same case. The child never
// has to confirm anything; the watching parent has no buttons; acting as carer A is a separate choice. The sentences match
// familyWords() in worker/index.js. Contact is never help; without contact the case stays open.

import XCTest
@testable import GlukoCareCore

final class FamilyRulesTests: XCTestCase {
    typealias P = DemoParameters
    let t0: Millis = 1_800_000_000_000
    let run = "11111111-2222-3333-4444-555555555555"

    func manual() -> CaseRecord { CaseEngine.start(.manual, now: t0, run: run) }
    func state(_ r: CaseRecord?, at ms: Millis) -> CaseState { CaseEngine.state(r, now: t0 + ms) }
    func act(_ a: CaseAction, _ role: Role, _ r: CaseRecord, at ms: Millis) throws -> CaseRecord {
        try CaseEngine.perform(a, role: role, run: run, record: r, now: t0 + ms)
    }

    func testRolesReadTheSameCaseAndOnlyTheActingParentHasSteps() {
        XCTAssertEqual(PhoneRole.child.caseRole, .patient)
        XCTAssertEqual(PhoneRole.parent.caseRole, .caregiverA)
        XCTAssertEqual(PhoneRole.parentActing.caseRole, .caregiverA)
        XCTAssertFalse(PhoneRole.child.acts)
        XCTAssertFalse(PhoneRole.parent.acts)
        XCTAssertTrue(PhoneRole.parentActing.acts)
        // The child has no step to take at any moment of the case: no mandatory reaction.
        let r = manual()
        for ms in stride(from: 0, through: P.alertDelay + 3 * P.caregiverWindow, by: 1000) {
            XCTAssertTrue(CaseEngine.allowedActions(state(r, at: ms), role: PhoneRole.child.caseRole).filter { $0 != .sensorLoss }.isEmpty, "child at \(ms) ms")
        }
    }

    func testIdleAndMonitoringNeedNobody() {
        XCTAssertEqual(FamilyRules.whoReacts(state(nil, at: 0)), FamilyLine(text: "Brak alarmu.", tone: .plain))
        let s = state(manual(), at: 1000)
        XCTAssertEqual(FamilyRules.whoReacts(s).text, "Czujnik działa. Alarmu do bliskich nie ma.")
        XCTAssertEqual(FamilyRules.whatIsHappening(s, role: .child), "Czujnik działa. Nic nie musisz robić.")
        XCTAssertTrue(FamilyRules.steps(s).isEmpty)
    }

    func testAlertAtAThenBWithTheWebWords() {
        let r = manual()
        let a = state(r, at: P.alertDelay)
        XCTAssertEqual(FamilyRules.whoReacts(a), FamilyLine(text: "Alarm u opiekuna A (rodzic). Nikt go jeszcze nie przejął.", tone: .bad))
        XCTAssertEqual(FamilyRules.whoReacts(a, adult: true).text, "Alarm u opiekuna A (bliska osoba). Nikt go jeszcze nie przejął.")
        XCTAssertTrue(FamilyRules.whatIsHappening(a, role: .child).contains("Nie musisz niczego potwierdzać"))
        XCTAssertEqual(FamilyRules.steps(a).map(\.mark), [.done, .now, .todo, .todo, .todo])
        let b = state(r, at: P.alertDelay + P.caregiverWindow)
        XCTAssertEqual(FamilyRules.whoReacts(b).text, "Opiekun A nie zareagował. Alarm u opiekuna B.")
        XCTAssertEqual(FamilyRules.steps(b).map(\.mark), [.done, .done, .now, .todo, .todo])
    }

    func testTakeOverIsNotContactAndContactIsNotHelp() throws {
        var r = try act(.accept, .caregiverA, manual(), at: P.alertDelay + 1000)
        let taken = state(r, at: P.alertDelay + 1500)
        XCTAssertEqual(FamilyRules.whoReacts(taken), FamilyLine(text: "Alarm przejął opiekun A (rodzic). Kontakt nie jest jeszcze potwierdzony.", tone: .info))
        XCTAssertEqual(FamilyRules.steps(taken).map(\.mark), [.done, .done, .skip, .skip, .todo], "B and the desk were not needed")
        XCTAssertTrue(FamilyRules.whatIsHappening(taken, role: .parent).contains("otwarta"))
        r = try act(.contact, .caregiverA, r, at: P.alertDelay + 3000)
        let done = state(r, at: P.alertDelay + 3500)
        XCTAssertEqual(FamilyRules.whoReacts(done), FamilyLine(text: "Kontakt potwierdził opiekun A (rodzic). To nie jest potwierdzenie pomocy.", tone: .ok))
        XCTAssertTrue(FamilyRules.whatIsHappening(done, role: .parent).contains("To nie jest potwierdzenie pomocy"))
        XCTAssertEqual(FamilyRules.steps(done).last?.mark, .done)
    }

    func testNoContactGoesToTheDeskAndStaysOpen() throws {
        let r = manual()
        let desk = state(r, at: P.alertDelay + 2 * P.caregiverWindow)
        XCTAssertEqual(FamilyRules.whoReacts(desk), FamilyLine(text: "Opiekunowie bez kontaktu: sprawa u dyżuru.", tone: .bad))
        XCTAssertEqual(FamilyRules.steps(desk).map(\.mark), [.done, .done, .done, .now, .todo])
        let lost = state(r, at: P.alertDelay + 2 * P.caregiverWindow + P.deskWindow + 1000)
        XCTAssertEqual(FamilyRules.whoReacts(lost).text, "Dyżur bez kontaktu. Sprawa zostaje otwarta.")
        XCTAssertNotEqual(FamilyRules.steps(lost).last?.mark, .done, "no contact: the case is not closed")
    }

    func testLateStepFromADoesNotChangeWhoReacts() throws {
        let r = try act(.accept, .caregiverB, manual(), at: P.alertDelay + P.caregiverWindow + 500)
        XCTAssertThrowsError(try act(.accept, .caregiverA, r, at: P.alertDelay + P.caregiverWindow + 900))
        XCTAssertEqual(FamilyRules.whoReacts(state(r, at: P.alertDelay + P.caregiverWindow + 1000)).text,
                       "Alarm przejął opiekun B. Kontakt nie jest jeszcze potwierdzony.")
    }

    func testOldReadingIsSaidToBeOld() throws {
        let r = try act(.sensorLoss, .patient, manual(), at: 1000)
        let s = state(r, at: 1000 + P.staleAfter + 500)
        XCTAssertTrue(FamilyRules.whatIsHappening(s, role: .parent).contains("nie jest bieżący"))
        XCTAssertTrue(FamilyRules.whatIsHappening(s, role: .child).contains("nie jest bieżący"))
    }
}
