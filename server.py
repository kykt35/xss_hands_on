#!/usr/bin/env python3
"""Local training server for the XSS and session hijacking hands-on."""

from __future__ import annotations

import argparse
import json
import os
import secrets
import time
from functools import partial
from http import HTTPStatus
from http.cookies import CookieError, SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

COOKIE_NAME = "tenjin_session_id"
SESSION_COOKIE_HTTPONLY_ENV = "SESSION_COOKIE_HTTPONLY"

USERS: dict[str, dict[str, Any]] = {
    "alice@example.test": {
        "id": "user-alice",
        "email": "alice@example.test",
        "password": "password",
        "name": "Alice",
        "role": "ランチ会員",
        "account": {
            "memberId": "TENJIN-001",
            "favoriteShop": "てんじんラーメン横丁",
            "savedMemo": "辛子高菜のある店を優先して探す",
            "points": 1280,
        },
    },
    "bob@example.test": {
        "id": "user-bob",
        "email": "bob@example.test",
        "password": "password",
        "name": "Bob",
        "role": "レビュー投稿者",
        "account": {
            "memberId": "TENJIN-002",
            "favoriteShop": "カフェ・ヒルネ",
            "savedMemo": "午後に作業しやすい席を探している",
            "points": 640,
        },
    },
}


def is_cookie_http_only_enabled() -> bool:
    return os.environ.get(SESSION_COOKIE_HTTPONLY_ENV) == "1"


def public_user(user: dict[str, Any]) -> dict[str, str]:
    return {
        "id": user["id"],
        "email": user["email"],
        "name": user["name"],
        "role": user["role"],
    }


def training_info(cookie_http_only: bool) -> dict[str, Any]:
    return {
        "cookieName": COOKIE_NAME,
        "httpOnly": cookie_http_only,
    }


def build_session_cookie(
    session_id: str,
    *,
    http_only: bool,
    max_age: int | None = None,
) -> str:
    parts = [f"{COOKIE_NAME}={session_id}", "Path=/", "SameSite=Lax"]
    if max_age is not None:
        parts.append(f"Max-Age={max_age}")
        if max_age <= 0:
            parts.append("Expires=Thu, 01 Jan 1970 00:00:00 GMT")
    if http_only:
        parts.append("HttpOnly")
    return "; ".join(parts)


class HandsOnRequestHandler(SimpleHTTPRequestHandler):
    sessions: dict[str, dict[str, Any]] = {}
    cookie_http_only = False
    quiet = False
    server_version = "XSSHandsOn/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        if not self.quiet:
            super().log_message(format, *args)

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/me":
            self.handle_me()
            return
        if path == "/api/account":
            self.handle_account()
            return
        if path.startswith("/api/"):
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "APIが見つかりません。"})
            return

        super().do_GET()

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/login":
            self.handle_login()
            return
        if path == "/api/logout":
            self.handle_logout()
            return
        if path.startswith("/api/"):
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "APIが見つかりません。"})
            return

        self.send_error(HTTPStatus.METHOD_NOT_ALLOWED)

    def send_json(
        self,
        status: int | HTTPStatus,
        payload: dict[str, Any],
        headers: list[tuple[str, str]] | None = None,
    ) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in headers or []:
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or "0")
        if length > 4096:
            raise ValueError("リクエストが大きすぎます。")
        if length == 0:
            return {}

        raw_body = self.rfile.read(length)
        try:
            payload = json.loads(raw_body.decode("utf-8"))
        except json.JSONDecodeError as exc:
            raise ValueError("JSONとして解釈できません。") from exc

        if not isinstance(payload, dict):
            raise ValueError("JSONオブジェクトを送信してください。")
        return payload

    def session_id_from_cookie(self) -> str | None:
        raw_cookie = self.headers.get("Cookie")
        if not raw_cookie:
            return None

        cookie = SimpleCookie()
        try:
            cookie.load(raw_cookie)
        except CookieError:
            return None

        morsel = cookie.get(COOKIE_NAME)
        return morsel.value if morsel else None

    def current_user(self) -> tuple[str | None, dict[str, Any] | None]:
        session_id = self.session_id_from_cookie()
        if not session_id:
            return None, None

        session = self.sessions.get(session_id)
        if not session:
            return session_id, None

        user = USERS.get(session["email"])
        if not user:
            self.sessions.pop(session_id, None)
            return session_id, None

        return session_id, user

    def handle_me(self) -> None:
        _, user = self.current_user()
        if not user:
            self.send_json(
                HTTPStatus.OK,
                {
                    "authenticated": False,
                    "user": None,
                    "training": training_info(self.cookie_http_only),
                },
            )
            return

        self.send_json(
            HTTPStatus.OK,
            {
                "authenticated": True,
                "user": public_user(user),
                "training": training_info(self.cookie_http_only),
            },
        )

    def handle_account(self) -> None:
        _, user = self.current_user()
        if not user:
            self.send_json(
                HTTPStatus.UNAUTHORIZED,
                {
                    "authenticated": False,
                    "error": "ログインが必要です。",
                    "training": training_info(self.cookie_http_only),
                },
            )
            return

        self.send_json(
            HTTPStatus.OK,
            {
                "authenticated": True,
                "user": public_user(user),
                "account": user["account"],
                "training": training_info(self.cookie_http_only),
            },
        )

    def handle_login(self) -> None:
        try:
            payload = self.read_json()
        except ValueError as exc:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        email = str(payload.get("email", "")).strip().lower()
        password = str(payload.get("password", ""))
        user = USERS.get(email)

        if not user or not secrets.compare_digest(password, user["password"]):
            self.send_json(
                HTTPStatus.UNAUTHORIZED,
                {
                    "authenticated": False,
                    "error": "メールアドレスまたはパスワードが違います。",
                    "training": training_info(self.cookie_http_only),
                },
            )
            return

        session_id = secrets.token_urlsafe(32)
        self.sessions[session_id] = {
            "email": user["email"],
            "createdAt": int(time.time()),
        }
        cookie = build_session_cookie(session_id, http_only=self.cookie_http_only)
        self.send_json(
            HTTPStatus.OK,
            {
                "authenticated": True,
                "user": public_user(user),
                "training": training_info(self.cookie_http_only),
            },
            headers=[("Set-Cookie", cookie)],
        )

    def handle_logout(self) -> None:
        session_id, _ = self.current_user()
        if session_id:
            self.sessions.pop(session_id, None)

        cookie = build_session_cookie(
            "",
            http_only=self.cookie_http_only,
            max_age=0,
        )
        self.send_json(
            HTTPStatus.OK,
            {
                "authenticated": False,
                "user": None,
                "training": training_info(self.cookie_http_only),
            },
            headers=[("Set-Cookie", cookie)],
        )


def create_handler(
    directory: str | Path,
    *,
    sessions: dict[str, dict[str, Any]] | None = None,
    cookie_http_only: bool = False,
    quiet: bool = False,
) -> partial[HandsOnRequestHandler]:
    class ConfiguredHandsOnRequestHandler(HandsOnRequestHandler):
        pass

    ConfiguredHandsOnRequestHandler.sessions = sessions if sessions is not None else {}
    ConfiguredHandsOnRequestHandler.cookie_http_only = cookie_http_only
    ConfiguredHandsOnRequestHandler.quiet = quiet
    return partial(ConfiguredHandsOnRequestHandler, directory=str(directory))


def serve(port: int, root: Path) -> None:
    cookie_http_only = is_cookie_http_only_enabled()
    handler = create_handler(root, cookie_http_only=cookie_http_only)
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print("XSS ハンズオンを起動します")
        print(f"ブラウザで次を開いてください: http://localhost:{port}")
        print(f"Session Cookie: {COOKIE_NAME}")
        print(f"HttpOnly: {'ON' if cookie_http_only else 'OFF'}")
        print("停止するには Ctrl+C を押してください")
        print()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n停止しました。")


def main() -> None:
    parser = argparse.ArgumentParser(description="XSS hands-on local server")
    parser.add_argument("port", nargs="?", type=int, default=8080)
    args = parser.parse_args()
    serve(args.port, Path(__file__).resolve().parent)


if __name__ == "__main__":
    main()
