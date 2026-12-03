# 開発ガイド（Codex CLI / Claude Code 共通）

## プロダクト
5歳の娘が毎日10分、iPad で英語を「読める → 書ける」ようになる Web アプリ。
仕様は docs/spec.md、予定は docs/roadmap.md。迷ったら設計原則（spec.md 冒頭）を優先する。

## 技術方針
- 素の HTML / CSS / JavaScript のみ。ビルドなし・フレームワークなし・外部CDNなし
- `index.html` をダブルクリック（file://）でも動くこと → ES Modules や fetch は使わず、
  `window.EA` 名前空間に通常の `<script>` で読み込む
- 保存は localStorage のみ（キー `ea-progress-v1`）。形式を変えるときは version を上げ、旧データを移行する
- iPad Safari が最優先。タップ領域は大きく（最低 64px）、ホバー前提の操作は作らない
- 公開は GitHub Pages

## ファイルの役割
- `data/scenes.js`：シーン・単語・表現・レベル・ステッカー（コンテンツ追加はここだけで済むようにする）
- `js/progress.js`：記録・出題選択・レベル解放（UI を持たない）
- `js/speech.js`：読み上げと効果音
- `js/handwriting.js`：手書きの判定（Lv5・Lv7）。基準を変えたら docs/spec.md も更新
- `data/greetings.js`・`data/cheers.js`：ミミのセリフ集
- `js/app.js`：画面描画と進行（`data-action` によるイベント委譲）
- `css/style.css`：見た目

## 子ども向けUIのルール
- 子どもが見る文字はひらがな＋英語。漢字は「おうちのひと」画面だけ
- 不正解で減点・ばつ印・赤い警告を出さない。必ず正解で終われる
- 日本語訳を出題に使わない（絵と音で意味を伝える）
- 1日の上限を守る

## コンテンツ追加の手順
1. `data/scenes.js` の `EA.SCENES` にシーンを追加（単語15語＋表現5つ、id は英小文字とハイフン）
2. 音声ファイルがあれば `assets/audio/<scene>/<word>.mp3` に置き、`audio` を指定
3. ブラウザで Lv1〜3 を一通り遊んで確認

## 確認
- `node --check js/*.js data/*.js` で構文チェック
- 実機（iPad Safari）で音声が出るか確認（iOS は最初のタップ後でないと音が出ない）
