# 拼音打字俠 Chinese Typing Fighter — 開發計劃

> 一個幫助學習 **普通話拼音 (Hanyu Pinyin)** 及 **粵語拼音 (粵拼 Jyutping)** 的網頁遊戲。
> 三個強度 × 三個模式 × 可開關提示。練習字詞取材自倪匡《奔龍》（13 章）。

---

## 1. 目標與範圍

| 項目 | 內容 |
|---|---|
| 目標用家 | 想學拼音／粵拼的人（小學生、成人學習者、想學粵語的普通話使用者，反之亦然） |
| 平台 | 網頁（桌面優先，手機可用），純前端、可離線，無需登入 |
| 語言 | 介面繁體中文（可切換簡體）；練習字可選繁／簡顯示 |
| 拼音系統 | 普通話：漢語拼音（數字聲調輸入，顯示時轉成調號）；粵語：粵拼 Jyutping（聲調 1–6） |
| 練習方式 | 「拼音模式」/「粵拼模式」/「雙拼模式」（同一字兩種都要打） |
| 不做（v1） | 帳號、雲端同步、多人對戰、語音辨識 |

---

## 2. 字詞來源：倪匡《奔龍》

### 2.1 來源勘察結果（已驗證）
- 目錄：`https://m.gulongbbs.com/wuxia/nikuang/benlong/`
- 13 章：`66161.html` → `66173.html`（第一章 … 第十三章），每章一頁，無分頁
- 編碼：**GB2312/GBK**（需 `iconv`/Python `decode('gbk', errors='ignore')`）
- 正文位於 `<div id="div_content">`，每章約 5,000 漢字，總計約 6–7 萬字
- 原文為**簡體字**

### 2.2 資料處理流程（Python，`pipeline/`）
```
scrape.py      → data/raw/ch01.txt … ch13.txt     （每頁間隔 2 秒、快取，不重複下載）
clean.py       → 去 HTML / 導航 / 版權字樣，保留正文段落
segment.py     → jieba 分詞 + 斷句（。！？；，）
annotate.py    → 拼音：pypinyin（詞組語境，處理多音字）
                 粵拼：ToJyutping / pycantonese（詞級）
                 繁體：OpenCC s2hk（香港字形）
grade.py       → 依字頻、筆畫、多音字、詞長分 3 級
export.py      → apps/web/public/data/*.json（遊戲讀取）
```
- **人工修正檔** `pipeline/overrides.yaml`：多音字、專名讀音錯誤時以此覆蓋（例：「長」cháng/zhǎng、「行」xíng/háng；粵語「了」liu5/liu1）。
- **品質報告** `data/report.md`：列出所有多音字、粵拼查無結果的字，供人工檢查。
- 只輸出**字、詞、短句（≤ 12 字）**及出處章節，不在遊戲內重現整篇小說（版權考量：作品仍受版權保護，`data/raw/` 加入 `.gitignore`，不公開發佈全文）。
- 例外：段落測試（`pipeline/paragraphs.py` → `apps/web/public/data/paragraphs.json`）由擁有者決定收錄 60 段 50–100 字原文（約全書 7%），只供逐字打拼音／粵拼練習。

### 2.3 資料格式（`packages/engine/src/types/data.ts` — 各組共用的「合約」）
```ts
type Level = 1 | 2 | 3;

interface Syllable {
  hanzi: string;          // 單字（簡）
  hanziTrad: string;      // 單字（繁）
  pinyin: string;         // "zhong1"（數字調，輕聲用 5）
  jyutping: string;       // "zung1"
  polyphonic: boolean;    // 是否多音字
}

interface Item {
  id: string;             // "w-000123"
  kind: 'char' | 'word' | 'phrase';
  text: string;           // 簡體
  textTrad: string;       // 繁體
  syllables: Syllable[];
  level: Level;
  freq: number;           // 在小說中出現次數
  chapter: number;        // 首次出現章節 1–13
  context?: string;       // 出處短句（≤ 20 字），學習模式顯示
}
```
輸出檔：`chars.json`（約 1,500 字）、`words.json`（約 3,000 詞）、`phrases.json`（約 500 短句）。

---

## 3. 三個強度（難度）

| | 初級 Easy | 中級 Medium | 高級 Hard |
|---|---|---|---|
| 題目 | 單字（高頻前 500） | 二字詞 | 三、四字詞／成語／短句（≤ 8 字） |
| 聲調 | **可不打聲調**（打錯聲調只扣少少分） | 必須打聲調 | 必須打聲調；包括多音字、輕聲、變調題 |
| 時限（挑戰模式） | 每題 12 秒 | 每題 8 秒 | 每題 5 秒（+ 每字 1 秒） |
| 拼寫寬容 | `v`=`ü`、大小寫、空格皆可 | 同左 | 同左，但不接受缺漏音節 |
| 分數倍率 | ×1 | ×1.5 | ×2 |

輸入規則（全部難度）：
- 拼音：`zhong1guo2` 或 `zhong1 guo2`；`ü` 可打 `v` 或 `u:`；輕聲打 `5` 或不打。
- 粵拼：`gwong2dung1waa2`；聲調 1–6。
- 雙拼模式：先打拼音，再打粵拼（同一題兩格）。

---

## 4. 提示系統（可開關）

設定頁 **「提示：開 / 關」**；開啟後每題可逐級求助（按 `Tab` 或點「💡」）：

| 提示級別 | 顯示內容 | 扣分 |
|---|---|---|
| 1 | 聲母（例：`zh_ g_`） | −10% |
| 2 | 不帶聲調的完整拼音（`zhong guo`） | −30% |
| 3 | 完整答案 + 發音 | −60%，該題記為「需複習」 |
| 🔊 讀音 | Web Speech API 讀出（普通話 `zh-CN`、粵語 `zh-HK`；瀏覽器不支援時隱藏按鈕） | 學習模式免費，其他模式 −10% |

- **聲調顏色**：提示開啟時，聲調以顏色標示（1 紅 2 橙 3 綠 4 藍 5/6 紫…），協助記憶。
- **錯誤即時提示**：提示開啟時，打錯會標出錯在聲母／韻母／聲調哪一部份。
- 測試模式中提示可開，但成績表會註明「使用提示 N 次」。

---

## 5. 三個遊戲模式

### 5.1 學習模式 Learn（無壓力）
- **按章節學習**：第一章 … 第十三章，每章為一個「課」，每課 20 個新字詞。
- 流程：顯示漢字 → 顯示拼音／粵拼（調號 + 聲調顏色）→ 播讀音 → 顯示原文出處句 → 用家**照打一次**確認 → 下一個。
- 「自己試」階段：隱藏答案再考一次，答錯放入複習。
- **間隔重複（Leitner 5 盒）**：答錯回到第 1 盒；複習時間 1/2/4/8/16 天。主頁顯示「今日需複習 N 個」。
- 附「拼音表」「粵拼表」參考頁（聲母、韻母、聲調示範字）。

### 5.2 測試模式 Test（檢驗程度）
- 選難度 + 拼音系統 + 題數（10 / 20 / 50）+ 範圍（全書或指定章節）。
- 不即時顯示對錯（可在設定改為即時），全部完成後出**成績表**：
  - 正確率、平均作答時間、等級（S ≥ 95%、A ≥ 85%、B ≥ 70%、C ≥ 50%、D）
  - **錯誤分析**：聲母錯（如 z/zh、n/l、粵語 n/l、gw/g）、韻母錯（in/ing、粵語 -n/-ng、-t/-k）、聲調錯（混淆矩陣 例：2↔3、粵語 3↔6）
  - 錯題清單 → 一鍵加入學習模式複習
- 歷史成績保存（最近 50 次），顯示進步曲線。

### 5.3 挑戰模式 Challenge —「打字俠」武俠對打
- **玩法**：玩家（俠客）對戰一連串對手。對手頭上浮現字詞，玩家輸入正確拼音即出招攻擊。
  - 答對 → 攻擊（傷害 = 基礎 × 難度倍率 × 連擊倍率）
  - 答錯／超時 → 對手攻擊，玩家扣血
  - **連擊 Combo**：連續答對 5/10/20 題 → 傷害 ×1.2/×1.5/×2，並觸發「絕招」動畫
  - 每 5 個小嘍囉後出現 **頭目 Boss**：題目為該章成語／長詞，血量高
- **關卡**：13 關對應 13 章（字詞取自該章），通關解鎖下一關；另有**無盡模式**（速度逐步加快，比最高分）。
- **生命**：初級 5 心、中級 3 心、高級 1 心（加上血條）。
- **分數**：`得分 = 100 × 難度倍率 × 連擊倍率 × 速度加成(剩餘時間比例) × (1 − 提示扣分)`
- 本機排行榜（localStorage，前 10 名），顯示名稱、分數、難度、日期。
- 美術：**原創**簡約水墨風 SVG/CSS 角色與背景（不使用小說人物名稱或任何現有遊戲的角色、美術）；對手為原創類型（山賊、刀客、劍客、黑衣人、頭目）。
- 音效：Web Audio 合成（擊中、連擊、受傷），可靜音。

---

## 6. 技術架構

| 層 | 選擇 | 原因 |
|---|---|---|
| 前端 | **Vite + React 18 + TypeScript** | 快、靜態輸出、易部署 |
| 樣式 | CSS Modules + CSS 變數（深／淺色） | 無額外依賴 |
| 狀態 | Zustand | 輕量 |
| 儲存 | localStorage（設定、進度、SRS、排行榜），全部 try/catch | 離線、免後端 |
| 測試 | Vitest（引擎單元測試）+ Playwright（端對端） | |
| 資料管線 | Python 3.12：requests、jieba、pypinyin、ToJyutping/pycantonese、opencc | 中文 NLP 生態最好 |
| 部署 | 靜態檔（`npm run build` → `dist/`），可放 Vercel / GitHub Pages | |

### 6.1 目錄結構
```
ChineseTypingFighter/
├── PLAN.md
├── pipeline/            # Python 資料管線（資料組）
│   ├── scrape.py clean.py segment.py annotate.py grade.py export.py
│   ├── overrides.yaml
│   └── requirements.txt
├── data/raw/            # 原文快取（.gitignore）
├── apps/web/public/data/  # chars.json words.json phrases.json
├── apps/mobile/         # Expo iPhone app
├── packages/engine/src/
│   ├── types/           # 共用型別（合約，由組長先寫）
│   └── engine/          # 純邏輯，無 UI（引擎組）
│   │   ├── romanization.ts   # 正規化、比對、數字調↔調號、錯誤分類
│   │   ├── questions.ts      # 依難度／章節出題
│   │   ├── scoring.ts        # 分數、連擊、提示扣分
│   │   ├── srs.ts            # Leitner 間隔重複
│   │   ├── hints.ts          # 提示生成
│   │   └── storage.ts        # localStorage 封裝
├── apps/web/src/
│   ├── ui/              # 畫面（介面組）
│   │   ├── screens/  Home, Settings, Learn, Test, TestResult, Challenge, Leaderboard, Charts
│   │   ├── components/  AnswerInput, HanziCard, HintBar, ToneColored, HpBar, Fighter
│   │   └── audio/  tts.ts, sfx.ts
│   └── main.tsx
└── apps/web/tests/e2e/
```

### 6.2 核心演算法要點
- **比對**：將輸入及答案都正規化（小寫、`v→ü`、去空格、輕聲 5 可省），逐音節比對，回傳 `{correct, perSyllable: [{initialOk, finalOk, toneOk}]}`。
- **音節切分**：用拼音／粵拼合法音節表做最長匹配（如 `xian` vs `xi'an` 以答案音節數決定）。
- **出題**：依難度過濾 → 依 SRS 到期優先 → 隨機；同一場不重複；高級加權多音字。
- **多音字**：答案以該詞語境讀音為準；若字典給出多讀音而語境不明，接受任一（記錄在 `alternatives`）。

---

## 7. 開發團隊（AI Agents）與分工

| 角色 | 負責 | 交付物 | 驗收 |
|---|---|---|---|
| **組長（我）** | 建專案骨架、寫共用型別合約、整合、最終驗收 | Vite 專案、`packages/engine/src/types/`、樣本資料 `apps/web/public/data/sample.json` | 全部畫面可玩、測試通過 |
| **資料組 Data Engineer** | `pipeline/` 全部 | 3 個 JSON + `data/report.md` | 13 章全部抓取；≥ 95% 字有拼音及粵拼；抽查 50 個多音字正確 |
| **引擎組 Engine Engineer** | `packages/engine/src/engine/` 全部 + Vitest | 純 TS 模組 | 單元測試 ≥ 90% 覆蓋；拼音／粵拼正規化、錯誤分類、計分、SRS 全測 |
| **介面組 Game/UI Engineer** | `apps/web/src/ui/` 全部畫面、挑戰模式動畫、音效 | 所有畫面 | 以樣本資料跑通三模式 × 三難度 × 提示開關 |
| **測試組 QA** | Playwright 端對端、手動試玩清單、無障礙檢查 | `tests/e2e/`、QA 報告 | 主要流程全過、手機寬度無橫向捲動 |

### 7.1 執行次序
1. **第 0 階段（組長，約 15 分鐘）**：建立 Vite 專案、型別合約、樣本資料（30 個手寫正確的字詞）。
2. **第 1 階段（三組並行）**：資料組、引擎組、介面組同時開工，各自只改自己目錄，靠型別合約對接。介面組先用樣本資料。
3. **第 2 階段（組長整合）**：接上真實 JSON，修正對接問題。
4. **第 3 階段（測試組）**：端對端測試 + 試玩報告 → 修 bug。
5. **第 4 階段**：`npm run build`，本機試玩；如需要再部署。

---

## 8. 里程碑與驗收清單

- [ ] 13 章字詞成功抽取，JSON 輸出
- [ ] 拼音、粵拼、繁簡三套資料完整，多音字報告已檢查
- [ ] 學習模式：章節課程、讀音、照打、SRS 複習
- [ ] 測試模式：設定、作答、成績表、錯誤分析、歷史
- [ ] 挑戰模式：13 關 + Boss + 無盡模式 + 排行榜
- [ ] 三個難度規則正確生效
- [ ] 提示開關及 3 級提示、扣分正確
- [ ] 拼音 / 粵拼 / 雙拼 三種輸入
- [ ] 深淺色、手機寬度、鍵盤操作（Enter 提交、Tab 提示、Esc 暫停）
- [ ] 單元測試 + 端對端測試全過

---

## 9. 風險與對策

| 風險 | 對策 |
|---|---|
| 多音字／粵拼自動標注錯誤 | 詞級標注 + `overrides.yaml` 人工修正 + 品質報告 |
| 網站封鎖或改版 | 首次下載即快取到 `data/raw/`，之後離線處理 |
| 瀏覽器無粵語 TTS | 偵測可用語音；無則隱藏 🔊，不影響遊戲 |
| 版權 | 只用字詞及短句作練習，不重現全文、不公開原文快取 |
| 小說用字偏書面／古雅 | 初級只取常用字表（現代漢語常用字 2500）與小說交集 |

---

## 10. 待確認事項（開工前）
1. 預設顯示**繁體**還是**簡體**？（建議：繁體，可切換）
2. 粵拼用 **Jyutping**（建議）還是耶魯 Yale？
3. 只做網頁版可以嗎？（建議：是）
