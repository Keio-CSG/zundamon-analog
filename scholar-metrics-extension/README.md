# Scholar Metrics（Chrome 拡張）

Google Scholar の研究者プロフィールページに、次の指標を表示する Chrome 拡張です。

- **c-score**（Ioannidis らの複合引用指標。NC / H / Hm / NCS / NCSF / NCSFL の 6 指標）
- **著者ポジション別**の論文数と被引用数（単著・筆頭・最終・中間・責任著者）
- **Top 10% / Top 1% 論文数**（OpenAlex の分野・出版年で正規化したパーセンタイル）を著者ポジション別に集計
- 論文リストの各行に「単著」「筆頭」「最終」「責任」「Top 1%」「Top 10%」のバッジ
- 平均 FWCI、論文ごとのデータの CSV 書き出し

ORCID & Researchmap Metrics 拡張の Google Scholar 版にあたります。

## インストール（開発者モード）

1. このフォルダ（`scholar-metrics-extension/`）をローカルに置きます。
2. Chrome で `chrome://extensions` を開き、右上の「デベロッパー モード」をオンにします。
3. 「パッケージ化されていない拡張機能を読み込む」でこのフォルダを選択します。
4. `https://scholar.google.com/citations?user=...` のプロフィールページを開くと、論文リストの上にパネルが表示されます。

ツールバーのアイコンをクリックすると設定ページが開きます。

## 仕組み

1. プロフィールの論文リストを `cstart` / `pagesize=100` で全件取得します（既定の上限は 1000 件）。
2. 被引用数の多い論文 15 本のタイトルを OpenAlex で検索し、名前が一致する著者からプロフィール本人の OpenAlex 著者 ID を特定します。
3. その著者 ID の全著作を OpenAlex から取得してタイトルで照合します。残った論文はタイトル検索で個別に照合します。
4. OpenAlex の著者リスト（`authorships`）から本人の位置を判定します。照合できなかった論文は Scholar の著者表記から推定します（著者表記が「…」で省略されている場合、最終著者は判定できません）。
5. 結果は `chrome.storage.local` にキャッシュされます（既定 7 日）。

### c-score

```
c = Σ ln(1 + x_i) / ln(1 + max_i)     (i = NC, H, Hm, NCS, NCSF, NCSFL)
```

| 指標 | 内容 |
| --- | --- |
| NC | 総被引用数 |
| H | h-index |
| Hm | Schreiber の hm-index（各論文を 1/著者数 として数える h-index） |
| NCS | 単著論文の被引用数 |
| NCSF | 単著＋筆頭著者論文の被引用数 |
| NCSFL | 単著＋筆頭＋最終著者論文の被引用数 |

正規化に使う最大値 `max_i` は設定ページで変更できます。初期値は全分野・キャリア通算の**概算値**です。Stanford/Elsevier「World's Top 2% Scientists」データセットと比べたい場合は、そのデータセットの最大値を入れてください。

## 注意

- Google Scholar の被引用数は自己引用を含み、Scopus より多めに出ます。そのため c-score は Top 2% データセットの値より高くなります（設定で被引用数を OpenAlex のものに切り替えられます）。
- Top 10% / 1% の判定は OpenAlex の `citation_normalized_percentile` を使っています。SciVal（Scopus）の Top 10% とは母集団も分野分類も異なります。
- 同姓同名の共著者や名前の表記揺れで位置判定を誤ることがあります。論文で使っている表記が違う場合は、設定の「名前の別表記」に追加してください。うまく特定できない場合は OpenAlex 著者 ID を直接指定できます。
- 短時間に何度も再計算すると、Google Scholar に CAPTCHA を求められることがあります。

## ファイル構成

| ファイル | 役割 |
| --- | --- |
| `manifest.json` | Manifest V3 定義 |
| `content.js` / `content.css` | プロフィールページへのパネル表示、Scholar の論文取得、OpenAlex 照合 |
| `lib/metrics.js` | 指標計算・名前照合・タイトル照合（DOM 非依存） |
| `background.js` | OpenAlex API へのリクエスト（リトライ、mailto / API キー付与） |
| `options.html` / `options.js` | 設定ページ |
