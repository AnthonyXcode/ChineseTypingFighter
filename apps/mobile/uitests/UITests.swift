import XCTest

/// Drives the installed app through every mode, answering from the bundled word lists,
/// and saves screenshots used for the App Store (SHOTS_DIR).
final class UITests: XCTestCase {
    struct Reading { let pinyin: String; let jyutping: String }
    static var readings: [String: Reading] = [:]
    static var passages: [[[String: Any]]] = []

    let app = XCUIApplication(bundleIdentifier: "com.chanyunyuen.typingfighter")
    var env: [String: String] { ProcessInfo.processInfo.environment }

    override class func setUp() {
        let dir = ProcessInfo.processInfo.environment["DATA_DIR"]!
        func json(_ f: String) -> [String: Any] {
            let d = try! Data(contentsOf: URL(fileURLWithPath: "\(dir)/\(f).json"))
            return try! JSONSerialization.jsonObject(with: d) as! [String: Any]
        }
        for f in ["extra", "phrases", "words", "chars"] {
            for it in json(f)["items"] as! [[String: Any]] {
                let syl = it["syllables"] as! [[String: Any]]
                readings[it["textTrad"] as! String] = Reading(
                    pinyin: syl.map { $0["pinyin"] as! String }.joined(),
                    jyutping: syl.map { $0["jyutping"] as! String }.joined())
            }
        }
        passages = (json("paragraphs")["paragraphs"] as! [[String: Any]]).map { $0["tokens"] as! [[String: Any]] }
    }

    override func setUp() {
        continueAfterFailure = false
        app.launch()
        XCTAssertTrue(button("挑戰模式").waitForExistence(timeout: 20), "home did not appear")
        pick("強度：初級") // settings persist between tests; start each from the same level
    }

    // MARK: helpers

    func button(_ label: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
    }
    func has(_ text: String, _ timeout: TimeInterval = 5) -> Bool {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch.waitForExistence(timeout: timeout)
    }
    func el(_ id: String) -> XCUIElement { app.descendants(matching: .any).matching(identifier: id).firstMatch }

    /// Key centres never move while a keyboard is up, so tap cached coordinates: far faster than a query per key.
    var keyPoints: [String: XCUICoordinate] = [:]
    func key(_ k: String) {
        if keyPoints[k] == nil {
            let e = el("key-\(k)")
            XCTAssertTrue(e.waitForExistence(timeout: 5), "no key \(k)")
            let f = e.frame
            keyPoints[k] = app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY))
        }
        keyPoints[k]!.tap()
    }
    func type(_ s: String) { s.forEach { key(String($0)) } }

    func prompt(_ timeout: TimeInterval = 8) -> (text: String, answer: String)? {
        let q = app.descendants(matching: .any).matching(NSPredicate(format: "identifier IN {'prompt-pinyin','prompt-jyutping'}")).firstMatch
        guard q.waitForExistence(timeout: timeout) else { return nil }
        let text = q.label
        guard let r = Self.readings[text] else { XCTFail("no reading for \(text)"); return nil }
        return (text, q.identifier == "prompt-pinyin" ? r.pinyin : r.jyutping)
    }

    func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        if let dir = env["SHOTS_DIR"] { try? png.write(to: URL(fileURLWithPath: "\(dir)/\(name).png")) }
    }
    func pick(_ label: String) { app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch.tap() }

    // MARK: tests

    func testChallenge() {
        button("挑戰模式").tap()
        button("第一章").tap()
        var hinted = false
        for i in 0..<9 {
            guard let q = prompt() else { return XCTFail("no prompt") }
            if i == 7 { key("hint"); key("hint"); hinted = true }
            type(q.answer)
            if i == 8 { shot("fight") }
            key("submit")
            if i == 4 { shot("fight-special") }
        }
        XCTAssertTrue(hinted)
        XCTAssertTrue(has("連擊"), "nine right answers should show a combo")
        _ = prompt()
        type("ma1")
        key("submit")
        XCTAssertTrue(has("正解"), "a miss shows the answer")
        shot("fight-miss")
        _ = prompt()
        button("返回").tap()
        XCTAssertTrue(has("暫停"))
        button("離開").tap()
        XCTAssertTrue(button("無盡模式").waitForExistence(timeout: 5))
        shot("stages")
    }

    func testChallengeTimeoutsEndTheRunAndSaveAScore() {
        // 初級 allows 12 s per question; automation types too slowly for harder levels
        button("挑戰模式").tap()
        button("無盡模式").tap()
        guard let q = prompt() else { return XCTFail("no prompt") }
        type(q.answer)
        key("submit")
        _ = prompt()
        XCTAssertTrue(has("力竭", 110), "running out of time ends the run")
        let name = app.textFields["俠名"]
        name.tap()
        name.typeText("Tester\n")
        XCTAssertTrue(has("Tester"))
        button("選關").tap()
        button("返回").tap()
        button("排行榜").tap()
        XCTAssertTrue(has("Tester"))
        shot("leaderboard")
        button("返回").tap()
        pick("強度：初級")
    }

    func testLearnThenBack() {
        pick("強度：中級")
        button("學習模式").tap()
        shot("chapters")
        button("第二章").tap()
        button("第 1 課").tap()
        for i in 0..<3 {
            guard let q = prompt() else { return XCTFail("no prompt") }
            if i == 1 { shot("learn") }
            if i == 2 {
                key("a"); key("1"); key("submit")
                XCTAssertTrue(has("再試一次"), "study cards must be typed again until right")
                for _ in 0..<2 { key("delete") }
            }
            type(q.answer)
            key("submit")
            if i == 1 {
                button("📖").tap()
                XCTAssertTrue(has("聲母"))
                shot("reason")
                button("📖").tap()
            }
            button("下一題").tap()
        }
        button("返回").tap()
        button("離開").tap()
        XCTAssertTrue(button("第 1 課").waitForExistence(timeout: 5))
        button("返回").tap()
        button("返回").tap()
        XCTAssertTrue(button("挑戰模式").waitForExistence(timeout: 5))
        pick("強度：初級")
    }

    func testTestModeResult() {
        button("測試模式").tap()
        button("開始測試").tap()
        for i in 0..<10 {
            guard let q = prompt() else { return XCTFail("no prompt") }
            type(i == 4 || i == 7 ? "zhen4" : q.answer)
            key("submit")
        }
        XCTAssertTrue(has("測試結果", 8))
        XCTAssertTrue(has("錯誤分析"))
        shot("result")
        button("加入複習").tap()
        XCTAssertTrue(has("已加入複習"))
    }

    func testParagraph() {
        button("段落測試").tap()
        shot("paragraph-setup")
        button("開始").tap()
        var tokens: [[String: Any]]?
        var last = ""
        for i in 0..<16 {
            let cur = el("prompt-current")
            XCTAssertTrue(cur.waitForExistence(timeout: 5))
            let deadline = Date().addingTimeInterval(4)
            while cur.label == last && Date() < deadline { usleep(50_000) }
            last = cur.label
            let parts = last.split(separator: " ")
            let idx = Int(parts[1])!
            if tokens == nil {
                let firsts = Self.passages.filter { $0.count > idx && ($0[idx]["t"] as? String) == String(parts[0]) }
                // several passages can start with the same char: read the line on screen to choose
                let seen = app.staticTexts.allElementsBoundByIndex.map(\.label).joined()
                tokens = firsts.first { p in seen.contains(p.prefix(6).map { $0["t"] as! String }.joined()) } ?? (firsts.count == 1 ? firsts[0] : nil)
                if tokens == nil { tokens = firsts.first }
            }
            let tok = tokens![idx]
            let py = tok["t"] as? String == String(parts[0]) ? tok["py"] as! String : "ma1"
            if i == 15 { key("hint"); key("hint"); shot("paragraph"); return }
            type(py) // the tone key submits
        }
    }

    func testChartsAndSettings() {
        button("拼音表").tap()
        pick("聲母 zh，例字 知")
        app.swipeUp(velocity: .slow)
        shot("charts")
        button("練習所選").tap()
        XCTAssertNotNil(prompt())
        button("返回").tap()
        button("離開").tap()
        button("清除").tap()
        button("返回").tap()
        shot("home")
        button("設定").tap()
        pick("外觀：墨夜")
        shot("settings-dark")
        button("返回").tap()
        shot("home-dark")
        app.terminate()
        app.launch()
        button("設定").tap()
        let dark = app.descendants(matching: .any).matching(NSPredicate(format: "label == '外觀：墨夜'")).firstMatch
        XCTAssertTrue(dark.waitForExistence(timeout: 5))
        XCTAssertTrue("\(dark.value ?? "")".hasSuffix(", checked"), "settings persist: \(dark.value ?? "")")
        pick("外觀：宣紙")
    }
}
