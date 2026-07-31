/**
 * 天神エリアの昼ごはん店データ（ダミー + メモリ上の登録店）
 * 登録したお店はページを再読み込みすると消えます（永続化なし）
 */

/** @typedef {{ id: string, name: string, genre: string, area: string, price: number, description: string, registeredBy?: string }} Restaurant */

/** @type {Restaurant[]} */
const INITIAL_RESTAURANTS = [
  {
    id: "1",
    name: "てんじんラーメン横丁",
    genre: "ラーメン",
    area: "福岡",
    price: 850,
    description: "博多とんこつ。昼は替え玉無料キャンペーン中。",
    url: "",
  },
  {
    id: "2",
    name: "福岡ショックド",
    genre: "定食",
    area: "福岡",
    price: 780,
    description: "日替わり定食が人気。ごはんおかわり自由。",
    url: "",
  },
  {
    id: "3",
    name: "カレー工房",
    genre: "カレー",
    area: "福岡",
    price: 900,
    description: "スパイス香る欧風カレー。サラダ付き。",
    url: "",
  },
  {
    id: "4",
    name: "ひるめし",
    genre: "うどん",
    area: "福岡",
    price: 650,
    description: "コシのあるうどん。天ぷらセットがおすすめ。",
    url: "",
  },
  {
    id: "5",
    name: "綴り食堂",
    genre: "和食・弁当",
    area: "大名",
    price: 1000,
    description: "地元野菜を使った日替わり弁当。テイクアウト可。",
    url: "",
  },
  {
    id: "6",
    name: "パスタ・デ・テンジン",
    genre: "イタリアン",
    area: "福岡",
    price: 980,
    description: "ランチパスタ＋スープ＋ドリンクセット。",
    url: "",
  },
  {
    id: "7",
    name: "天神どんぶり屋",
    genre: "丼",
    area: "福岡",
    price: 720,
    description: "親子丼・カツ丼が定番。並盛りでボリューム満点。",
    url: "",
  },
  {
    id: "8",
    name: "カフェ・ヒルネ",
    genre: "カフェ",
    area: "福岡",
    price: 880,
    description: "ランチプレートと自家焙煎コーヒーのセット。",
    url: "",
  },
];

/** @type {Restaurant[]} */
let restaurants = structuredClone(INITIAL_RESTAURANTS);

let nextUserId = 1;

/**
 * @returns {Restaurant[]}
 */
export function getAllRestaurants() {
  return restaurants;
}

/**
 * @param {string} keyword
 * @returns {Restaurant[]}
 */
export function searchRestaurants(keyword) {
  const normalized = keyword.trim().toLowerCase();
  if (!normalized) {
    return restaurants;
  }

  return restaurants.filter((restaurant) => {
    const haystack = [
      restaurant.name,
      restaurant.genre,
      restaurant.area,
      restaurant.description,
      restaurant.registeredBy ?? "",
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalized);
  });
}

/**
 * @param {string} id
 * @returns {Restaurant | undefined}
 */
export function findRestaurantById(id) {
  return restaurants.find((restaurant) => restaurant.id === id);
}

/**
 * @param {Omit<Restaurant, "id"> & { id?: string }} input
 * @returns {Restaurant}
 */
export function addRestaurant(input) {
  const restaurant = {
    id: input.id ?? `user-${nextUserId++}`,
    name: input.name,
    genre: input.genre,
    area: input.area,
    price: input.price,
    description: input.description,
    registeredBy: input.registeredBy,
  };

  restaurants = [restaurant, ...restaurants];
  return restaurant;
}

/**
 * @param {number} price
 * @returns {string}
 */
export function formatPrice(price) {
  return `${price.toLocaleString("ja-JP")} 円`;
}
