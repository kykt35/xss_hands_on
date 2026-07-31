import { findRestaurantById, formatPrice } from "./data/restaurants.js";
import { initAuth } from "./auth.js";
import { initComments } from "./comments.js";
import { closeModal, initModals, openModal } from "./modal.js";
import { initRegister } from "./register.js";
import { initSearch, updateSelectedInUrl } from "./search.js";

function renderShopDetail(shop) {
  const title = document.getElementById("detail-title");
  const meta = document.getElementById("detail-meta");
  const description = document.getElementById("detail-description");
  const badge = document.getElementById("detail-badge");

  if (!title || !meta || !description || !badge) {
    return;
  }

  title.textContent = shop.name;
  meta.textContent = `${shop.genre} · ${shop.area} · 昼 ${formatPrice(shop.price)}`;
  description.textContent = shop.description;
  badge.hidden = !shop.registeredBy;
  badge.textContent = shop.registeredBy
    ? `みんなの登録（登録者: ${shop.registeredBy}）`
    : "";
}

/** @type {ReturnType<typeof initComments> | undefined} */
let comments;

/** @type {{ highlightSelection: (id: string) => void, refresh: () => void } | undefined} */
let searchController;

function selectShop(shopId) {
  const shop = findRestaurantById(shopId);
  if (!shop) {
    return;
  }

  updateSelectedInUrl(shopId);
  renderShopDetail(shop);
  comments?.showForShop(shopId);
  searchController?.highlightSelection(shopId);
  openModal("detail-modal");
}

if (window.__tenjinLunchGuideInitialized) {
  // ライブリロード等で app.js が再評価された場合は二重登録を防ぐ
} else {
  window.__tenjinLunchGuideInitialized = true;

  comments = initComments();
  initModals();
  initAuth();

  const openRegisterButton = document.getElementById("open-register-modal");
  openRegisterButton?.addEventListener("click", () => {
    const message = document.getElementById("register-message");
    if (message) {
      message.textContent = "";
    }
    openModal("register-modal");
  });

  searchController = initSearch(selectShop);

  initRegister((shopId) => {
    searchController?.refresh();
    closeModal("register-modal");
    selectShop(shopId);
  });

  if (!searchController) {
    comments?.clearView();
  }
}
