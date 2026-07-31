/**
 * コメント機能（XSS 脆弱性あり）
 *
 * 【体験】お店への感想コメント → HTML / スクリプトが実行される
 * 【修正】appendCommentVulnerable を appendCommentSafe に差し替える
 */

// ===== 脆弱な実装（ハンズオン開始時） =====
function appendCommentVulnerable(list, author, body) {
  list.innerHTML += `
    <li class="comment-item">
      <p class="comment-item__author">${author}</p>
      <p class="comment-item__body">${body}</p>
    </li>
  `;
}

// ===== 安全な実装（修正後） =====
// function appendCommentSafe(list, author, body) {
//   const li = document.createElement("li");
//   li.className = "comment-item";
//
//   const authorElement = document.createElement("p");
//   authorElement.className = "comment-item__author";
//   authorElement.textContent = author;
//
//   const bodyElement = document.createElement("p");
//   bodyElement.className = "comment-item__body";
//   bodyElement.textContent = body;
//
//   li.append(authorElement, bodyElement);
//   list.appendChild(li);
// }

/** @type {Map<string, { author: string, body: string }[]>} */
const commentStore = new Map();

export function initComments() {
  const form = document.getElementById("comment-form");
  const authorInput = document.getElementById("comment-author");
  const bodyInput = document.getElementById("comment-body");
  const list = document.getElementById("comment-list");
  const placeholder = document.getElementById("comment-placeholder");

  if (!form || !authorInput || !bodyInput || !list || !placeholder) {
    return;
  }

  /** @type {string | null} */
  let activeShopId = null;

  function renderComments(shopId) {
    activeShopId = shopId;
    const comments = commentStore.get(shopId) ?? [];

    if (comments.length === 0) {
      list.innerHTML = "";
      placeholder.hidden = false;
      return;
    }

    placeholder.hidden = true;
    list.innerHTML = comments
      .map(
        (comment) => `
          <li class="comment-item">
            <p class="comment-item__author">${comment.author}</p>
            <p class="comment-item__body">${comment.body}</p>
          </li>
        `
      )
      .join("");
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!activeShopId) {
      return;
    }

    const author = authorInput.value.trim() || "匿名";
    const body = bodyInput.value.trim();
    if (!body) {
      return;
    }

    const comments = commentStore.get(activeShopId) ?? [];
    comments.push({ author, body });
    commentStore.set(activeShopId, comments);

    placeholder.hidden = true;
    appendCommentVulnerable(list, author, body);

    bodyInput.value = "";
  });

  return {
    showForShop(shopId) {
      renderComments(shopId);
    },
    clearView() {
      activeShopId = null;
      list.innerHTML = "";
      placeholder.hidden = false;
    },
  };
}
