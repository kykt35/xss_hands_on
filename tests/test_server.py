import json
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

from server import COOKIE_NAME, create_handler


class HandsOnServerTest(unittest.TestCase):
    def setUp(self):
        self.tmpdir = TemporaryDirectory()
        Path(self.tmpdir.name, "index.html").write_text(
            "<!doctype html><title>test</title>",
            encoding="utf-8",
        )
        self.start_server()

    def tearDown(self):
        self.stop_server()
        self.tmpdir.cleanup()

    def start_server(self, *, cookie_http_only=False):
        self.sessions = {}
        handler = create_handler(
            self.tmpdir.name,
            sessions=self.sessions,
            cookie_http_only=cookie_http_only,
            quiet=True,
        )
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.base_url = f"http://127.0.0.1:{self.httpd.server_port}"

    def stop_server(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=2)

    def restart_server(self, *, cookie_http_only=False):
        self.stop_server()
        self.start_server(cookie_http_only=cookie_http_only)

    def request(self, method, path, *, payload=None, cookie=None):
        headers = {}
        body = None
        if payload is not None:
            body = json.dumps(payload).encode("utf-8")
            headers["Content-Type"] = "application/json"
        if cookie:
            headers["Cookie"] = cookie

        request = urllib.request.Request(
            f"{self.base_url}{path}",
            data=body,
            headers=headers,
            method=method,
        )
        try:
            with urllib.request.urlopen(request) as response:
                return self.decode_response(response)
        except urllib.error.HTTPError as error:
            try:
                return self.decode_response(error)
            finally:
                error.close()

    def decode_response(self, response):
        raw_body = response.read()
        body = raw_body.decode("utf-8")
        content_type = response.headers.get("Content-Type", "")
        payload = json.loads(body) if body and "application/json" in content_type else body
        return response.status, response.headers, payload

    def login(self, email="alice@example.test"):
        status, headers, payload = self.request(
            "POST",
            "/api/login",
            payload={"email": email, "password": "password"},
        )
        self.assertEqual(status, 200)
        cookie_header = headers.get("Set-Cookie")
        self.assertIsNotNone(cookie_header)
        cookie_pair = cookie_header.split(";", 1)[0]
        return cookie_pair, headers, payload

    def test_static_index_is_served(self):
        status, _, _ = self.request("GET", "/")

        self.assertEqual(status, 200)

    def test_login_me_account_and_logout_contract(self):
        status, _, payload = self.request("GET", "/api/me")
        self.assertEqual(status, 200)
        self.assertFalse(payload["authenticated"])
        self.assertEqual(payload["training"]["cookieName"], COOKIE_NAME)

        status, _, payload = self.request("GET", "/api/account")
        self.assertEqual(status, 401)
        self.assertFalse(payload["authenticated"])

        cookie_pair, headers, payload = self.login()
        cookie_header = headers.get("Set-Cookie")
        self.assertIn(f"{COOKIE_NAME}=", cookie_header)
        self.assertIn("Path=/", cookie_header)
        self.assertIn("SameSite=Lax", cookie_header)
        self.assertNotIn("HttpOnly", cookie_header)
        self.assertTrue(payload["authenticated"])
        self.assertEqual(payload["user"]["email"], "alice@example.test")
        self.assertNotIn("password", payload["user"])

        status, _, payload = self.request("GET", "/api/me", cookie=cookie_pair)
        self.assertEqual(status, 200)
        self.assertTrue(payload["authenticated"])
        self.assertEqual(payload["user"]["name"], "Alice")

        status, _, payload = self.request("GET", "/api/account", cookie=cookie_pair)
        self.assertEqual(status, 200)
        self.assertEqual(payload["account"]["memberId"], "TENJIN-001")
        self.assertNotIn("password", payload["user"])

        status, headers, payload = self.request("POST", "/api/logout", cookie=cookie_pair)
        self.assertEqual(status, 200)
        self.assertFalse(payload["authenticated"])
        self.assertIn("Max-Age=0", headers.get("Set-Cookie"))

        status, _, payload = self.request("GET", "/api/me", cookie=cookie_pair)
        self.assertEqual(status, 200)
        self.assertFalse(payload["authenticated"])

    def test_invalid_login_is_rejected(self):
        status, _, payload = self.request(
            "POST",
            "/api/login",
            payload={"email": "alice@example.test", "password": "wrong"},
        )

        self.assertEqual(status, 401)
        self.assertFalse(payload["authenticated"])
        self.assertEqual(self.sessions, {})

    def test_copied_session_cookie_authenticates_as_same_user(self):
        copied_cookie, _, _ = self.login("bob@example.test")

        status, _, payload = self.request("GET", "/api/me", cookie=copied_cookie)
        self.assertEqual(status, 200)
        self.assertTrue(payload["authenticated"])
        self.assertEqual(payload["user"]["email"], "bob@example.test")

        status, _, payload = self.request("GET", "/api/account", cookie=copied_cookie)
        self.assertEqual(status, 200)
        self.assertEqual(payload["account"]["memberId"], "TENJIN-002")

    def test_httponly_training_mode_adds_cookie_attribute(self):
        self.restart_server(cookie_http_only=True)

        _, headers, payload = self.login()
        cookie_header = headers.get("Set-Cookie")

        self.assertIn("HttpOnly", cookie_header)
        self.assertTrue(payload["training"]["httpOnly"])
