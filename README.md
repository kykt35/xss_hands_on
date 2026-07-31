# 天神昼ごはんガイド — XSS ハンズオン

天神エリアのランチスポットを**検索・登録・コメント**できるサンプルWebアプリです。  
**検索機能**と**コメント機能**に意図的な XSS 脆弱性が含まれています。

## 起動方法

```bash
./start.sh
```

http://localhost:8080 をブラウザで開きます（`file://` では動きません）。

## 機能

| 機能 | 説明 | XSS |
|------|------|-----|
| 検索 | 店名・ジャンル・エリアで絞り込み | あり（`src/search.js`） |
| 登録 | だれでも新しいお店を追加 | なし |
| コメント | お店への感想を投稿 | あり（`src/comments.js`） |

登録・コメントは**メモリ上のみ**です。ページを再読み込みすると消えます。

## ディレクトリ構成

```text
src/
  app.js
  search.js
  register.js
  comments.js
  data/
    restaurants.js   # ダミー8店 + 登録店（メモリ）
```

## 初期データ（ダミー8店）

- てんじんラーメン横丁（ラーメン）
- 福岡食堂（定食）
- 天神カレー工房（カレー）
- 博多うどん ひるめし（うどん）
- 綴り食堂（和食・弁当）
- パスタ・デ・テンジン（イタリアン）
- 天神どんぶり屋（丼）
- カフェ・ヒルネ（カフェ）

## ハンズオン

### 1. 検索の XSS — `src/search.js`

- 通常: `ラーメン` で検索
- 体験: `<img src=x onerror=alert('search-xss')>` をキーワードに入力
- 修正: `innerHTML` → `textContent` + DOM API

### 2. コメントの XSS — `src/comments.js`

- お店を選択してコメント投稿
- 体験: `<img src=x onerror=alert('comment-xss')>`
- 修正: `appendCommentVulnerable` → `appendCommentSafe`

## 注意

本教材は学習目的です。店舗データは架空のサンプルです。
