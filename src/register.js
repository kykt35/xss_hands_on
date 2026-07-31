/**
 * お店登録機能（メモリ上のみ・再読み込みで消える）
 * だれでも登録可能。表示は search.js 側で行います。
 */

import { addRestaurant } from "./data/restaurants.js";

/**
 * @param {(shopId: string) => void} onRegistered
 */
export function initRegister(onRegistered) {
  const form = document.getElementById("register-form");
  const nameInput = document.getElementById("register-name");
  const genreInput = document.getElementById("register-genre");
  const areaInput = document.getElementById("register-area");
  const priceInput = document.getElementById("register-price");
  const descriptionInput = document.getElementById("register-description");
  const nicknameInput = document.getElementById("register-nickname");
  const message = document.getElementById("register-message");

  if (
    !form ||
    !nameInput ||
    !genreInput ||
    !areaInput ||
    !priceInput ||
    !descriptionInput ||
    !nicknameInput ||
    !message
  ) {
    return;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = nameInput.value.trim();
    const genre = genreInput.value.trim();
    const area = areaInput.value.trim();
    const price = Number(priceInput.value);
    const description = descriptionInput.value.trim();
    const registeredBy = nicknameInput.value.trim() || "匿名";

    if (!name || !genre || !area || !description || Number.isNaN(price) || price <= 0) {
      message.textContent = "店名・ジャンル・エリア・価格・ひとことを入力してください。";
      return;
    }

    const shop = addRestaurant({
      name,
      genre,
      area,
      price,
      description,
      registeredBy,
    });

    message.textContent = `「${shop.name}」を登録しました。検索結果に追加されています。`;
    form.reset();
    areaInput.value = "天神";

    onRegistered(shop.id);
  });
}
