async function requestJson(path, options = {}) {
  const { headers = {}, ...fetchOptions } = options;
  const response = await fetch(path, {
    credentials: "same-origin",
    ...fetchOptions,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "認証APIの呼び出しに失敗しました。");
  }

  return data;
}

async function loadSession() {
  const me = await requestJson("/api/me");
  if (!me.authenticated) {
    return { ...me, account: null };
  }

  const account = await requestJson("/api/account");
  return {
    ...account,
    training: account.training ?? me.training,
  };
}

async function login(email, password) {
  return requestJson("/api/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

async function logout() {
  return requestJson("/api/logout", { method: "POST" });
}

function setText(element, value) {
  if (element) {
    element.textContent = value;
  }
}

function setMessage(element, message, type = "") {
  if (!element) {
    return;
  }

  element.textContent = message;
  element.classList.toggle("is-error", type === "error");
  element.classList.toggle("is-success", type === "success");
}

function updateTrainingInfo(cookieMode, training) {
  if (!cookieMode || !training) {
    return;
  }

  cookieMode.textContent = `Cookie: ${training.cookieName} / HttpOnly ${
    training.httpOnly ? "ON" : "OFF"
  }`;
}

function emitAuthChanged() {
  window.dispatchEvent(new CustomEvent("auth-state-changed"));
}

function getHeaderElements() {
  return {
    loginLink: document.getElementById("site-login-link"),
    logoutButton: document.getElementById("site-logout-button"),
    userLabel: document.getElementById("site-auth-user"),
  };
}

function renderHeader(elements, session) {
  const authenticated = Boolean(session?.authenticated);

  if (elements.loginLink) {
    elements.loginLink.hidden = authenticated;
  }
  if (elements.logoutButton) {
    elements.logoutButton.hidden = !authenticated;
  }
  if (elements.userLabel) {
    elements.userLabel.hidden = !authenticated;
    elements.userLabel.textContent = authenticated ? `${session.user.name} でログイン中` : "";
  }
}

export function initHeaderAuth() {
  const elements = getHeaderElements();
  if (!elements.loginLink && !elements.logoutButton && !elements.userLabel) {
    return { refresh() {} };
  }

  async function refresh() {
    try {
      renderHeader(elements, await loadSession());
    } catch {
      renderHeader(elements, { authenticated: false });
    }
  }

  elements.logoutButton?.addEventListener("click", async () => {
    try {
      await logout();
    } finally {
      emitAuthChanged();
    }
  });

  refresh();
  return { refresh };
}

function getSidebarElements() {
  return {
    guestPanel: document.getElementById("auth-guest-panel"),
    userPanel: document.getElementById("auth-user-panel"),
    message: document.getElementById("auth-message"),
    cookieMode: document.getElementById("auth-cookie-mode"),
    userName: document.getElementById("auth-user-name"),
    userEmail: document.getElementById("auth-user-email"),
    userRole: document.getElementById("auth-user-role"),
    memberId: document.getElementById("auth-member-id"),
    favoriteShop: document.getElementById("auth-favorite-shop"),
    savedMemo: document.getElementById("auth-saved-memo"),
    points: document.getElementById("auth-points"),
  };
}

function renderSidebarLoggedOut(elements, training) {
  if (elements.guestPanel) {
    elements.guestPanel.hidden = false;
  }
  if (elements.userPanel) {
    elements.userPanel.hidden = true;
  }

  updateTrainingInfo(elements.cookieMode, training);
  setText(elements.userName, "");
  setText(elements.userEmail, "");
  setText(elements.userRole, "");
  setText(elements.memberId, "");
  setText(elements.favoriteShop, "");
  setText(elements.savedMemo, "");
  setText(elements.points, "");
}

function renderSidebarLoggedIn(elements, session) {
  if (elements.guestPanel) {
    elements.guestPanel.hidden = true;
  }
  if (elements.userPanel) {
    elements.userPanel.hidden = false;
  }

  updateTrainingInfo(elements.cookieMode, session.training);
  setText(elements.userName, session.user.name);
  setText(elements.userEmail, session.user.email);
  setText(elements.userRole, session.user.role);
  setText(elements.memberId, session.account.memberId);
  setText(elements.favoriteShop, session.account.favoriteShop);
  setText(elements.savedMemo, session.account.savedMemo);
  setText(elements.points, `${session.account.points.toLocaleString("ja-JP")} pt`);
}

function initSidebarAuth() {
  const elements = getSidebarElements();
  if (!elements.guestPanel && !elements.userPanel && !elements.cookieMode) {
    return { refresh() {} };
  }

  async function refresh() {
    try {
      const session = await loadSession();
      setMessage(elements.message, "");

      if (!session.authenticated) {
        renderSidebarLoggedOut(elements, session.training);
        return;
      }

      renderSidebarLoggedIn(elements, session);
    } catch (error) {
      renderSidebarLoggedOut(elements);
      setMessage(elements.message, error.message, "error");
    }
  }

  refresh();
  return { refresh };
}

function getLoginPageElements() {
  return {
    formPanel: document.getElementById("login-form-panel"),
    form: document.getElementById("login-form"),
    emailInput: document.getElementById("login-email"),
    passwordInput: document.getElementById("login-password"),
    message: document.getElementById("login-message"),
    authenticatedPanel: document.getElementById("login-authenticated-panel"),
    authenticatedUser: document.getElementById("login-authenticated-user"),
    cookieMode: document.getElementById("login-cookie-mode"),
  };
}

function renderLoginPageLoggedOut(elements, training) {
  if (elements.formPanel) {
    elements.formPanel.hidden = false;
  }
  if (elements.authenticatedPanel) {
    elements.authenticatedPanel.hidden = true;
  }
  updateTrainingInfo(elements.cookieMode, training);
}

function renderLoginPageLoggedIn(elements, session) {
  if (elements.formPanel) {
    elements.formPanel.hidden = true;
  }
  if (elements.authenticatedPanel) {
    elements.authenticatedPanel.hidden = false;
  }

  updateTrainingInfo(elements.cookieMode, session.training);
  setText(
    elements.authenticatedUser,
    `${session.user.name}（${session.user.email}）`,
  );
}

export function initLoginPage() {
  const elements = getLoginPageElements();
  if (!elements.form || !elements.emailInput || !elements.passwordInput) {
    return { refresh() {} };
  }

  async function refresh() {
    try {
      const session = await loadSession();
      if (!session.authenticated) {
        renderLoginPageLoggedOut(elements, session.training);
        return;
      }

      renderLoginPageLoggedIn(elements, session);
    } catch (error) {
      renderLoginPageLoggedOut(elements);
      setMessage(elements.message, error.message, "error");
    }
  }

  elements.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage(elements.message, "");

    try {
      await login(elements.emailInput.value, elements.passwordInput.value);
      elements.passwordInput.value = "";
      setMessage(elements.message, "ログインしました。", "success");
      emitAuthChanged();
      await refresh();
    } catch (error) {
      setMessage(elements.message, error.message, "error");
    }
  });

  refresh();
  return { refresh };
}

export function initAuth() {
  const header = initHeaderAuth();
  const sidebar = initSidebarAuth();

  window.addEventListener("auth-state-changed", () => {
    header.refresh();
    sidebar.refresh();
  });
}
