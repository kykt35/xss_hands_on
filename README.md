# 天神昼ごはんガイド — XSS / Session ハンズオン

天神エリアのランチスポットを**検索・登録・コメント**できるサンプルWebアプリです。
**検索機能**と**コメント機能**に意図的なXSS脆弱性が含まれています。
ログイン機能では、Cookie + Session方式とSession ID流出時の影響をローカル環境で確認できます。

## 起動方法

```bash
./start.sh
```

http://localhost:8080 をブラウザで開きます（`file://` では動きません）。
ログインフォームは http://localhost:8080/login.html から開けます。

Node.jsで起動する場合:

```bash
node server.mjs 8080
```

防御確認用にHttpOnly Cookieを有効化する場合:

```bash
SESSION_COOKIE_HTTPONLY=1 ./start.sh
SESSION_COOKIE_HTTPONLY=1 node server.mjs 8080
```

## テスト

```bash
python3 -m unittest discover tests
```

## 機能

| 機能 | 説明 | XSS |
|------|------|-----|
| 検索 | 店名・ジャンル・エリアで絞り込み | あり（`src/search.js`） |
| 登録 | だれでも新しいお店を追加 | なし |
| コメント | お店への感想を投稿 | あり（`src/comments.js`） |
| ログイン | 学習用アカウントでCookie + Session方式を確認 | なし |

登録・コメント・Sessionは**メモリ上のみ**です。サーバを再起動すると消えます。

## 学習用アカウント

| メールアドレス | パスワード |
|---|---|
| `alice@example.test` | `password` |
| `bob@example.test` | `password` |

## ディレクトリ構成

```text
server.py             # 静的配信 + 学習用Session API
server.mjs            # Node.js版の静的配信 + 学習用Session API
tests/test_server.py  # Session APIのテスト
src/
  app.js
  auth.js             # ログインUI
  search.js
  register.js
  comments.js
  data/
    restaurants.js    # ダミー8店 + 登録店（メモリ）
```

## ハンズオン

### 1. 検索のXSS — `src/search.js`

- 通常: `ラーメン` で検索
- 体験: `<img src=x onerror=alert('search-xss')>` をキーワードに入力
- Cookie確認: `<img src=x onerror="alert(document.cookie)">`
- 修正: `innerHTML` → `textContent` + DOM API

### 2. コメントのXSS — `src/comments.js`

- お店を選択してコメント投稿
- 体験: `<img src=x onerror=alert('comment-xss')>`
- Cookie確認: `<img src=x onerror="alert(document.cookie)">`
- 修正: `appendCommentVulnerable` → `appendCommentSafe`

### 3. ログインとSession

1. ヘッダーの「ログイン」からログインページを開く
2. サンプルアカウントでログインする
3. Developer Toolsを開く
4. Application（またはStorage）→ Cookies → `http://localhost:8080` を開く
5. `tenjin_session_id` の値を確認する
6. `GET /api/me` と `GET /api/account` はCookieのSession IDをもとにログイン中ユーザーを判断する

### 4. セッションハイジャック体験

1. ブラウザAで `alice@example.test` としてログインする
2. Developer Toolsで `tenjin_session_id` を控える
3. 別ブラウザまたは別プロファイルで `http://localhost:8080` を開く
4. Developer Toolsで `tenjin_session_id` を作成または書き換え、ブラウザAの値を入れる
5. ページを再読み込みする
6. パスワードを入力していないのにAliceとして扱われることを確認する

Session IDはログイン状態を参照する鍵です。鍵を持つ人が本人として扱われうることを確認します。

### 5. HttpOnlyの差分確認

通常起動では教材目的で `tenjin_session_id` に `HttpOnly` を付けていません。
この状態ではXSSから `document.cookie` を読むとSession IDが見えます。

`SESSION_COOKIE_HTTPONLY=1 ./start.sh` で再起動すると、Cookieに `HttpOnly` が付きます。
同じXSSを試しても `document.cookie` には `tenjin_session_id` が表示されません。

`HttpOnly` はSession IDの直接読み取りを防ぐ助けになりますが、XSSそのものの対策ではありません。
出力時エスケープ、CSP、HTTPS、Secure属性、Sessionの有効期限やログアウト時の無効化も組み合わせて考えます。

## 注意

本教材は学習目的のローカル環境向けです。店舗データとアカウントは架空のサンプルです。
このログイン実装を本番サービスへ流用しないでください。
