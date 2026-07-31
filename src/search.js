/**
 * 検索機能（XSS 脆弱性あり）
 *
 * 【体験】お店名の検索 → URL の ?q= を直接編集して XSS を確認
 * 【修正】renderSearchSummary / renderResultList で innerHTML をやめ textContent を使う
 */

import {
  findRestaurantById,
  formatPrice,
  getAllRestaurants,
  searchRestaurants,
} from "./data/restaurants.js";

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function setQueryParams(params) {
  const url = new URL(window.location.href);
  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      url.searchParams.set(key, value);
    } else {
      url.searchParams.delete(key);
    }
  });
  window.history.replaceState({}, "", url);
}

// ===== 脆弱な実装（ハンズオン開始時） =====
function renderSearchSummaryVulnerable(element, keyword, count) {
  if (!keyword) {
    element.innerHTML = `<strong>${count}</strong> 件を表示しています`;
    return;
  }

  element.innerHTML = `${keyword}の検索結果: <strong>${count}</strong> 件`;
}

function renderResultListVulnerable(listElement, shopList) {
  if (shopList.length === 0) {
    listElement.innerHTML = `<li class="result-empty">該当するお店が見つかりませんでした。</li>`;
    return;
  }

  listElement.innerHTML = shopList
    .map(
      (shop) => `
        <li>
          <button type="button" class="result-item" data-id="${shop.id}">
            <span class="result-item__name">${shop.name}</span>
            <span class="result-item__meta">
              ${shop.genre} · ${shop.area} · 昼 ${formatPrice(shop.price)}
              ${shop.registeredBy ? " · みんなの登録" : ""}
            </span>
          </button>
        </li>
      `
    )
    .join("");
}

// ===== 安全な実装（修正後） =====
// function renderSearchSummarySafe(element, keyword, count) {
//   element.textContent = keyword
//     ? `「${keyword}」の検索結果: ${count} 件`
//     : `天神エリアの昼ごはん店 ${count} 件を表示しています`;
// }
//
// function renderResultListSafe(listElement, shopList, onSelect) {
//   listElement.replaceChildren();
//   if (shopList.length === 0) {
//     const empty = document.createElement("li");
//     empty.className = "result-empty";
//     empty.textContent = "該当するお店が見つかりませんでした。";
//     listElement.appendChild(empty);
//     return;
//   }
//
//   shopList.forEach((shop) => {
//     const li = document.createElement("li");
//     const button = document.createElement("button");
//     button.type = "button";
//     button.className = "result-item";
//     button.dataset.id = shop.id;
//
//     const name = document.createElement("span");
//     name.className = "result-item__name";
//     name.textContent = shop.name;
//
//     const meta = document.createElement("span");
//     meta.className = "result-item__meta";
//     meta.textContent = `${shop.genre} · ${shop.area} · 昼 ${formatPrice(shop.price)}${shop.registeredBy ? " · みんなの登録" : ""}`;
//
//     button.append(name, meta);
//     button.addEventListener("click", () => onSelect(shop.id));
//     li.appendChild(button);
//     listElement.appendChild(li);
//   });
// }

/**
 * @param {(id: string) => void} onSelect
 */
export function initSearch(onSelect) {
  const form = document.getElementById("search-form");
  const input = document.getElementById("search-input");
  const summary = document.getElementById("search-summary");
  const list = document.getElementById("result-list");

  if (!form || !input || !summary || !list) {
    return;
  }

  list.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const button = target.closest(".result-item");
    if (!button || !list.contains(button)) {
      return;
    }

    const id = button.getAttribute("data-id");
    if (id) {
      onSelect(id);
    }
  });

  function runSearch(keyword) {
    const results = searchRestaurants(keyword);
    renderSearchSummaryVulnerable(summary, keyword, results.length);
    renderResultListVulnerable(list, results);
    return results;
  }

  const initialKeyword = getQueryParam("q") ?? "";
  input.value = initialKeyword;
  runSearch(initialKeyword);

  const initialSelected = getQueryParam("id");
  if (initialSelected && findRestaurantById(initialSelected)) {
    onSelect(initialSelected);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const keyword = input.value.trim();
    setQueryParams({ q: keyword, id: getQueryParam("id") });
    runSearch(keyword);
  });

  return {
    highlightSelection(selectedId) {
      list.querySelectorAll(".result-item").forEach((button) => {
        button.classList.toggle("is-selected", button.dataset.id === selectedId);
      });
    },
    refresh() {
      runSearch(input.value.trim());
    },
    getCount() {
      return getAllRestaurants().length;
    },
  };
}

export function updateSelectedInUrl(selectedId) {
  setQueryParams({ q: getQueryParam("q"), id: selectedId });
}
