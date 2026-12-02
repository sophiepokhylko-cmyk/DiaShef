const API_URL = 'https://recipe-app-backend-6l3r.onrender.com';

const isInSubfolder = /\/(index|recipes|SignLog)\/[^/]+\.html$/i.test(window.location.pathname);
const ASSET_PREFIX = isInSubfolder ? '../' : '';

const emptyHeart = `${ASSET_PREFIX}img/уподобане 1.png`;
const filledHeart = `${ASSET_PREFIX}img/уподобане заповнене.png`;
const STORAGE_KEY = 'diaShefFavorites';
const FAVORITES_META_KEY = 'diaShefFavoritesMeta';
const RECIPES_CACHE_KEY = 'diaShefRecipesById';
const LIKE_DELTAS_KEY = 'diaShefRecipeLikesCount';
const ACCOUNT_SESSION_KEY = 'diaShefUserAccount';
const USERS_DB_KEY = 'diaShefUsersDb';
const MAX_CARD_DESC_LENGTH = 50;
const CARDS_PER_PAGE = 6;
const POPULAR_CARDS_COUNT = 4;

const LIKE_SELECTOR = '.likeImg, .likepopular, .likepopular2, .likepopular3, [data-favorite-btn]';
const rememberBtn = document.getElementById('remember-btn');
const checkboxImg = document.getElementById('checkbox-img');

let favorites = (JSON.parse(localStorage.getItem(STORAGE_KEY)) || []).map(String);
let favoriteCardTemplate = null;
let popularRecipesPool = [];

function readAccountSession() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNT_SESSION_KEY)) || null;
  } catch (_) {
    return null;
  }
}

function readUsersDb() {
  try {
    const parsed = JSON.parse(localStorage.getItem(USERS_DB_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function isUserRegisteredOrLoggedIn() {
  try {
    const session = readAccountSession();
    if (session && (session.email || session.id)) return true;

    const usersDb = readUsersDb();
    if (Array.isArray(usersDb) && usersDb.some((u) => u && u.email)) return true;

    const userId = localStorage.getItem('userId') || localStorage.getItem('user_id');
    return Boolean(userId && userId !== 'demo-user');
  } catch (_) {
    return false;
  }
}

function getAccountPagePath() {
  return isUserRegisteredOrLoggedIn()
    ? `${ASSET_PREFIX}account.html`
    : `${ASSET_PREFIX}SignLog.html`;
}

function syncHeaderLoginLinks() {
  const target = getAccountPagePath();
  document.querySelectorAll('.top a.login, a.login').forEach((link) => {
    link.href = target;
  });
}

function writeAccountSession(account) {
  if (!account || typeof account !== 'object') {
    localStorage.removeItem(ACCOUNT_SESSION_KEY);
    localStorage.removeItem('userId');
    localStorage.removeItem('user_id');
    syncHeaderLoginLinks();
    return;
  }
  localStorage.setItem(ACCOUNT_SESSION_KEY, JSON.stringify(account));
  if (account.id) {
    localStorage.setItem('userId', String(account.id));
    localStorage.setItem('user_id', String(account.id));
  }
  syncHeaderLoginLinks();
}

function saveUserToDb(user) {
  if (!user || !user.email) return user;
  const emailLower = String(user.email).trim().toLowerCase();
  const db = readUsersDb();
  const existingIdx = db.findIndex((u) => String(u.email).trim().toLowerCase() === emailLower);
  const prevUser = existingIdx >= 0 ? db[existingIdx] : {};
  const nextPassword =
    user.password !== undefined && String(user.password) !== ''
      ? String(user.password)
      : String(prevUser.password ?? '');

  const normalizedUser = {
    ...prevUser,
    ...user,
    id: String(
      user.id ||
        prevUser.id ||
        `user-${btoa(unescape(encodeURIComponent(emailLower))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || Date.now()}`
    ),
    email: String(user.email).trim(),
    password: nextPassword,
    remember: user.remember !== undefined ? Boolean(user.remember) : Boolean(prevUser.remember),
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    db[existingIdx] = normalizedUser;
  } else {
    db.push(normalizedUser);
  }
  localStorage.setItem(USERS_DB_KEY, JSON.stringify(db));
  return normalizedUser;
}

window.DiaShefAuth = {
  readAccountSession,
  writeAccountSession,
  readUsersDb,
  saveUserToDb,
  syncHeaderLoginLinks,
};

function readFavoritesTimestamps() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITES_META_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

function writeFavoritesTimestamps(mapObj) {
  localStorage.setItem(FAVORITES_META_KEY, JSON.stringify(mapObj || {}));
}

function recordFavoriteAddedTimestamp(recipeId) {
  const id = String(recipeId ?? '').trim();
  if (!id) return;
  const mapObj = readFavoritesTimestamps();
  const maxSeq = Object.values(mapObj).reduce((max, item) => {
    const seq = typeof item === 'object' && item !== null ? Number(item.seq ?? 0) : Number(item ?? 0);
    return Number.isFinite(seq) && seq > max ? seq : max;
  }, 0);
  mapObj[id] = {
    addedAt: Date.now(),
    seq: maxSeq + 1,
  };
  writeFavoritesTimestamps(mapObj);
}

function removeFavoriteAddedTimestamp(recipeId) {
  const id = String(recipeId ?? '').trim();
  if (!id) return;
  const mapObj = readFavoritesTimestamps();
  delete mapObj[id];
  writeFavoritesTimestamps(mapObj);
}

function readLikeDeltas() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LIKE_DELTAS_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

function writeLikeDeltas(mapObj) {
  localStorage.setItem(LIKE_DELTAS_KEY, JSON.stringify(mapObj || {}));
}

function adjustLikeDelta(recipeId, deltaChange) {
  const id = String(recipeId ?? '').trim();
  if (!id) return;
  const deltas = readLikeDeltas();
  deltas[id] = Number(deltas[id] ?? 0) + deltaChange;
  writeLikeDeltas(deltas);
}

function extractLikesCountFromRecipe(recipe) {
  if (!recipe || typeof recipe !== 'object') return 0;
  const fields = [
    recipe.favorites_count,
    recipe.likes_count,
    recipe.favorite_count,
    recipe.like_count,
    recipe.likes,
    recipe.favorites,
    recipe.popularity,
  ];
  for (const val of fields) {
    if (Array.isArray(val)) return val.length;
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) return num;
  }
  return 0;
}

function getEffectiveLikesCount(recipe, recipeId) {
  const id = String(recipeId ?? recipe?.id ?? '').trim();
  const base = extractLikesCountFromRecipe(recipe);
  const delta = Number(readLikeDeltas()[id] ?? 0);
  return Math.max(0, base + (Number.isFinite(delta) ? delta : 0));
}

function limitCardDescription(text) {
  return String(text ?? '').trim();
}

function normalizeBool(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s === 'true' || s === '1' || s === 'yes' || s === 'так';
  }
  return false;
}

function normalizeStr(val) {
  return String(val ?? '').trim().toLowerCase();
}

function resolveAssetPath(path) {
  if (!path) return `${ASSET_PREFIX}img/Фото страви.png`;
  const clean = String(path).trim();
  if (/^(https?:\/\/|data:|blob:|\.\.\/)/i.test(clean)) {
    return clean;
  }
  return `${ASSET_PREFIX}${clean.replace(/^\.?\//, '')}`;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function runWithConcurrency(items, limit, worker) {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length > 0) {
      const next = queue.shift();
      if (next !== undefined) {
        await worker(next);
      }
    }
  });
  await Promise.all(runners);
}

function getCurrentUserId() {
  const session = readAccountSession();
  return (
    session?.id ||
    localStorage.getItem('userId') ||
    localStorage.getItem('user_id') ||
    'demo-user'
  );
}

function saveFavorites(list) {
  favorites = [...new Set(list.map(String).filter(Boolean))];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
}

function readRecipesCache() {
  try {
    return JSON.parse(localStorage.getItem(RECIPES_CACHE_KEY)) || {};
  } catch (_) {
    return {};
  }
}

function saveRecipeToCache(recipeId, recipe) {
  if (!recipeId || !recipe) return;
  const id = String(recipeId).trim();
  if (!id || id === '1') return;
  const cache = readRecipesCache();
  cache[id] = { ...(cache[id] || {}), ...recipe, id };
  localStorage.setItem(RECIPES_CACHE_KEY, JSON.stringify(cache));
}

function extractRecipePayload(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (Array.isArray(raw)) return raw[0] || null;
  if (raw.recipe && typeof raw.recipe === 'object') return raw.recipe;
  if (raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) return raw.data;
  return raw;
}

function formatPrepTime(val) {
  if (val === undefined || val === null) return '';
  const str = String(val).trim();
  if (!str) return '';
  if (/хв|год|min/i.test(str)) return str;
  return `${str} хв`;
}

function getFixedFirstRecipe() {
  return {
    id: '1',
    title: 'Боул із куркою та кіноа',
    description: limitCardDescription('Легка, корисна та ситна страва, яка чудово підійде для обіду. Поєднання ніжної курки, кіноа, свіжих овочів і авокадо — це ідеальний баланс смаку та користі'),
    image: 'img/Боул із куркою та кіноа.png',
    prep_time: 35,
    cooking_time: '35 хв',
    calories: '420 ккал',
    calories_num: 420,
    bread_units: '1,5 ХО',
    category: 'Основні страви',
    meal_type: 'Обід',
    is_low_calorie: false,
    is_gluten_free: true,
    is_lactose_free: true,
    is_vegetarian: false,
    _isFixedFirst: true,
  };
}

function normalizeRecipeFromDb(rawItem, fallbackId = null) {
  const item = extractRecipePayload(rawItem);
  if (!item || typeof item !== 'object') return null;

  const id = String(
    item.id ?? item.recipe_id ?? item.recipeId ?? fallbackId ?? ''
  ).trim();
  if (!id) return null;

  const title =
    item.title ??
    item.name ??
    item.dish_name ??
    item.recipe_title ??
    (id === '1' ? 'Боул із куркою та кіноа' : `Рецепт #${id}`);

  const description =
    item.description ??
    item.short_description ??
    item.text ??
    item.summary ??
    item.content ??
    (id === '1' ? limitCardDescription('Легка, корисна та ситна страва, яка чудово підійде для обіду. Поєднання ніжної курки, кіноа, свіжих овочів і авокадо — це ідеальний баланс смаку та користі') : '');

  const image =
    item.photo ??
    item.image ??
    item.image_url ??
    item.photo_url ??
    item.img ??
    (id === '1' ? 'img/Боул із куркою та кіноа.png' : 'img/Фото страви.png');

  const prepTimeNum = Number(
    String(item.prep_time ?? item.cooking_time ?? item.time ?? item.cook_time ?? '').replace(
      /[^\d.]/g,
      ''
    )
  );
  const cooking_time = formatPrepTime(
    item.prep_time ?? item.cooking_time ?? item.time ?? item.cook_time ?? (id === '1' ? 35 : '')
  );

  const caloriesNum = Number(String(item.calories ?? item.kcal ?? '').replace(/[^\d.]/g, ''));
  const calories =
    item.calories !== undefined && item.calories !== null && String(item.calories).trim() !== ''
      ? String(item.calories).includes('ккал')
        ? String(item.calories)
        : `${item.calories} ккал`
      : id === '1'
        ? '420 ккал'
        : '';

  const bread_units =
    item.bread_units !== undefined && item.bread_units !== null && String(item.bread_units).trim() !== ''
      ? String(item.bread_units).includes('ХО') || String(item.bread_units).includes('вуглеводів')
        ? String(item.bread_units)
        : `${item.bread_units} ХО`
      : id === '1'
        ? '1,5 ХО'
        : '';

  return {
    ...item,
    id,
    title: String(title),
    description: String(description),
    image: String(image),
    prep_time: Number.isFinite(prepTimeNum) ? prepTimeNum : item.prep_time,
    cooking_time,
    calories,
    calories_num: Number.isFinite(caloriesNum) ? caloriesNum : null,
    bread_units,
    category: item.category ?? (id === '1' ? 'Основні страви' : ''),
    meal_type: item.meal_type ?? (id === '1' ? 'Обід' : ''),
    difficulty: item.difficulty ?? '',
    servings: item.servings ?? 1,
    is_low_calorie: normalizeBool(item.is_low_calorie),
    is_gluten_free: normalizeBool(item.is_gluten_free),
    is_lactose_free: normalizeBool(item.is_lactose_free),
    is_vegetarian: normalizeBool(item.is_vegetarian),
    _isFixedFirst: id === '1',
  };
}

function buildPopularCardElement(recipe, idx) {
  const id = String(recipe?.id ?? idx + 1).trim();
  const isFirst = id === '1';
  const title = String(recipe?.title || (isFirst ? 'Боул із куркою та кіноа' : `Рецепт #${id}`)).trim();
  const meal = String(recipe?.meal_type || recipe?.category || 'Обід').trim();
  const time = formatPrepTime(recipe?.prep_time ?? recipe?.cooking_time ?? recipe?.time) || '20 хв';
  const kcal =
    recipe?.calories
      ? String(recipe.calories).includes('ккал')
        ? String(recipe.calories)
        : `${recipe.calories} ккал`
      : '295 ккал';
  const carbs =
    recipe?.carbs !== undefined && recipe?.carbs !== null && String(recipe.carbs).trim() !== ''
      ? String(recipe.carbs).includes('вуглеводів')
        ? String(recipe.carbs)
        : `${recipe.carbs}г вуглеводів`
      : recipe?.bread_units || '12г вуглеводів';

  const imgSrc = resolveAssetPath(recipe?.image || recipe?.photo || 'img/Фото страви.png');
  const isFav = favorites.includes(id);

  const card = document.createElement('div');
  card.className = `likehtmldivdish${(idx % 4) + 1} popularbanner`;
  card.dataset.recipeId = id;

  card.innerHTML = `
    <button class="likepopular" type="button" data-favorite-btn data-recipe-id="${id}" aria-label="Вподобати">
      <img src="${isFav ? filledHeart : emptyHeart}" class="likeImg ${isFav ? 'is-liked' : ''}" data-recipe-id="${id}" alt="Вподобати" />
    </button>
    <a href="${isFirst ? `${ASSET_PREFIX}recipes/recipe1.html` : `${ASSET_PREFIX}recipe.html?id=${encodeURIComponent(id)}`}">
      <img class="likehtmldivdishimg1" src="${imgSrc}" alt="${title.replace(/"/g, '"')}">
    </a>
    <p class="likehtmldivdish1text">${title}</p>
    <div class="likehtmldivdishinfo">
      <div><img class="vectorleaf" src="${ASSET_PREFIX}img/VectorLeaf.png" alt=""><p>${meal}</p></div>
      <div><img class="vectorleafclock" src="${ASSET_PREFIX}img/clock.png" alt=""><p>${time}</p></div>
    </div>
    <hr>
    <div class="likehtmldivdishinfo2">
      <div><img src="${ASSET_PREFIX}img/flame.png" alt=""><p>${kcal}</p></div>
      <div><img src="${ASSET_PREFIX}img/wheat.png" alt=""><p>${carbs}</p></div>
    </div>
  `;

  const imgEl = card.querySelector('.likehtmldivdishimg1');
  if (imgEl) {
    imgEl.addEventListener(
      'error',
      () => {
        imgEl.src = `${ASSET_PREFIX}img/Фото страви.png`;
      },
      { once: true }
    );
  }

  return card;
}

function renderPopularRecipesSection(recipesList = popularRecipesPool) {
  const popularContainer = document.querySelector('.low .lowpopular');
  if (!popularContainer) return;

  const sourceList = Array.isArray(recipesList) && recipesList.length > 0 ? recipesList : [getFixedFirstRecipe()];
  const sorted = [...sourceList]
    .map((recipe, idx) => {
      const id = String(recipe?.id ?? idx + 1).trim();
      return {
        recipe,
        id,
        idx,
        likesCount: getEffectiveLikesCount(recipe, id),
      };
    })
    .sort((a, b) => {
      if (b.likesCount !== a.likesCount) return b.likesCount - a.likesCount;
      return a.idx - b.idx;
    });

  const topItems = sorted.slice(0, POPULAR_CARDS_COUNT).map((item) => item.recipe);
  const frag = document.createDocumentFragment();
  topItems.forEach((recipe, idx) => {
    frag.appendChild(buildPopularCardElement(recipe, idx));
  });
  popularContainer.replaceChildren(frag);
  refreshAllHeartsState();
}

async function loadPopularRecipesSection() {
  const popularContainer = document.querySelector('.low .lowpopular');
  if (!popularContainer) return;

  const cachedMap = readRecipesCache();
  const initialPool = [
    getFixedFirstRecipe(),
    ...Object.values(cachedMap)
      .map((item, idx) => normalizeRecipeFromDb(item, item?.id ?? idx + 2))
      .filter(Boolean),
  ];

  const uniqueInitial = [];
  const seenInitial = new Set();
  for (const r of initialPool) {
    const id = String(r.id);
    if (!seenInitial.has(id)) {
      seenInitial.add(id);
      uniqueInitial.push(r);
    }
  }
  popularRecipesPool = uniqueInitial;
  renderPopularRecipesSection(popularRecipesPool);

  try {
    const res = await fetchWithTimeout(`${API_URL}/recipes/`, {}, 5000);
    if (!res.ok) return;

    const data = await res.json();
    const rawList = Array.isArray(data) ? data : (data.recipes ?? data.items ?? data.data ?? []);

    const fetchedMap = new Map();
    fetchedMap.set('1', getFixedFirstRecipe());

    rawList.forEach((rawItem, idx) => {
      const norm = normalizeRecipeFromDb(rawItem, rawItem?.id ?? rawItem?.recipe_id ?? idx + 1);
      if (!norm) return;
      if (String(norm.id) === '1') {
        fetchedMap.set('1', {
          ...getFixedFirstRecipe(),
          ...rawItem,
          id: '1',
          image: 'img/Боул із куркою та кіноа.png',
          _isFixedFirst: true,
        });
      } else {
        fetchedMap.set(String(norm.id), norm);
        saveRecipeToCache(norm.id, norm);
      }
    });

    popularRecipesPool = Array.from(fetchedMap.values());
    renderPopularRecipesSection(popularRecipesPool);
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.error('Не вдалося завантажити популярні рецепти з бекенду:', err);
    }
  }
}

async function fetchRecipeByIdFromBackend(recipeId, { forceRefresh = false } = {}) {
  const safeId = String(recipeId ?? '').trim();
  if (!safeId) return null;

  if (safeId === '1') {
    return getFixedFirstRecipe();
  }

  if (!forceRefresh) {
    const cachedSession = sessionStorage.getItem(`recipe_${safeId}`);
    if (cachedSession) {
      try {
        const parsed = JSON.parse(cachedSession);
        const normalized = normalizeRecipeFromDb(parsed, safeId);
        if (normalized) return normalized;
      } catch (_) {}
    }

    const cachedLocal = readRecipesCache()[safeId];
    if (cachedLocal) {
      return normalizeRecipeFromDb(cachedLocal, safeId);
    }
  }

  try {
    const res = await fetchWithTimeout(
      `${API_URL}/recipes/${encodeURIComponent(safeId)}`,
      {},
      5000
    );
    if (!res.ok) return null;

    const raw = await res.json();
    const payload = extractRecipePayload(raw);
    if (!payload || typeof payload !== 'object') return null;

    const merged = { ...payload, id: safeId };
    sessionStorage.setItem(`recipe_${safeId}`, JSON.stringify(merged));

    const normalized = normalizeRecipeFromDb(merged, safeId);
    if (normalized) {
      saveRecipeToCache(safeId, normalized);
      return normalized;
    }
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.error(`Помилка завантаження рецепта #${safeId} з бекенду:`, err);
    }
  }

  return null;
}

function getRecipeIdForHeart(el) {
  if (!el) return null;

  const directId =
    el.dataset.recipeId ||
    el.closest('[data-recipe-id]')?.dataset.recipeId ||
    el.closest('.recipe-card')?.dataset.recipeId;

  if (directId) return String(directId);

  const urlId = new URLSearchParams(window.location.search).get('id');
  if (urlId) return String(urlId);

  return null;
}

function getHeartImage(el) {
  if (!el) return null;
  if (el.tagName === 'IMG') return el;
  return el.querySelector('img') || el;
}

function updateAllHeartsForRecipe(recipeId, isLiked) {
  const targetId = String(recipeId);
  document.querySelectorAll(LIKE_SELECTOR).forEach((el) => {
    const id = getRecipeIdForHeart(el);
    if (id && id === targetId) {
      const img = getHeartImage(el);
      if (img && img.tagName === 'IMG') {
        img.src = isLiked ? filledHeart : emptyHeart;
      }
      el.classList.toggle('is-liked', isLiked);
    }
  });
}

function refreshAllHeartsState() {
  favorites = (JSON.parse(localStorage.getItem(STORAGE_KEY)) || []).map(String);
  document.querySelectorAll(LIKE_SELECTOR).forEach((el) => {
    const recipeId = getRecipeIdForHeart(el);
    if (recipeId) {
      const isLiked = favorites.includes(recipeId);
      const img = getHeartImage(el);
      if (img && img.tagName === 'IMG') {
        img.src = isLiked ? filledHeart : emptyHeart;
      }
      el.classList.toggle('is-liked', isLiked);
    }
  });
}
window.refreshAllHeartsState = refreshAllHeartsState;

function syncFavoritesContainerState() {
  const container = document.querySelector('.likehtmldivdishes');
  if (!container) return;

  container.classList.toggle('has-scroll', favorites.length > 4);

  container.querySelectorAll('[data-recipe-id]').forEach((card) => {
    const cardId = String(card.dataset.recipeId);
    if (!favorites.includes(cardId)) {
      card.remove();
    }
  });

  if (favorites.length === 0) {
    container.innerHTML = '<p>У вас поки немає вподобаних рецептів.</p>';
  }
}

async function loadFavoritesFromBackend() {
  const userId = getCurrentUserId();
  if (!userId || userId === 'demo-user') return null;

  try {
    const res = await fetchWithTimeout(
      `${API_URL}/users/${encodeURIComponent(userId)}/favorites`,
      {},
      5000
    );
    if (!res.ok) return null;

    const data = await res.json();
    const rawList = Array.isArray(data) ? data : (data.favorites ?? data.items ?? []);
    const ids = [];
    const recipesMap = new Map();
    const cached = readRecipesCache();

    for (const item of rawList) {
      const rawId =
        typeof item === 'object' && item !== null
          ? (item.recipe_id ?? item.recipeId ?? item.id ?? '')
          : item;
      const id = String(rawId ?? '').trim();
      if (!id) continue;

      ids.push(id);
      if (typeof item === 'object' && item !== null) {
        const normalized = normalizeRecipeFromDb(item, id);
        if (normalized) {
          recipesMap.set(id, normalized);
          saveRecipeToCache(id, normalized);
        }
      } else if (id === '1') {
        recipesMap.set(id, getFixedFirstRecipe());
      } else if (cached[id]) {
        recipesMap.set(id, normalizeRecipeFromDb(cached[id], id));
      }
    }

    const missingIds = ids.filter((id) => !recipesMap.has(id));
    if (missingIds.length > 0) {
      await runWithConcurrency(missingIds, 6, async (id) => {
        const details = await fetchRecipeByIdFromBackend(id);
        if (details) recipesMap.set(id, details);
      });
    }

    saveFavorites(ids);
    refreshAllHeartsState();
    return recipesMap;
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.error('Помилка завантаження улюблених:', err);
    }
    return null;
  }
}

async function openRecipeFromBackend(recipeId) {
  if (!recipeId) return;
  const safeId = String(recipeId).trim();
  if (safeId === '1') {
    window.location.href = `${ASSET_PREFIX}recipes/recipe1.html`;
    return;
  }

  const targetUrl = `${ASSET_PREFIX}recipe.html?id=${encodeURIComponent(safeId)}`;
  if (!sessionStorage.getItem(`recipe_${safeId}`)) {
    try {
      await fetchRecipeByIdFromBackend(safeId);
    } catch (_) {}
  }
  window.location.href = targetUrl;
}

async function syncFavoriteWithBackend(recipeId, isFavorite) {
  const userId = getCurrentUserId();
  if (!recipeId || !userId || userId === 'demo-user') return;

  const url = `${API_URL}/users/${encodeURIComponent(userId)}/favorites/${encodeURIComponent(recipeId)}`;
  try {
    const response = await fetchWithTimeout(
      url,
      { method: isFavorite ? 'POST' : 'DELETE' },
      5000
    );
    if (!response.ok) {
      console.warn(`Сервер повернув статус ${response.status} для ${url}`);
    }
  } catch (error) {
    if (error?.name !== 'AbortError') {
      console.error('Помилка синхронізації вподобань:', error);
    }
  }
}

function fillFavoriteCard(card, recipeId, recipe) {
  const safeId = String(recipeId);
  const data =
    safeId === '1'
      ? getFixedFirstRecipe()
      : recipe || readRecipesCache()[safeId] || {};

  card.style.display = '';
  card.id = `favorite-card-${safeId}`;
  card.dataset.recipeId = safeId;

  const btn = card.querySelector('.likepopular3');
  if (btn) {
    btn.id = `favorite-recipe-${safeId}`;
    btn.dataset.recipeId = safeId;
  }

  const imgEl = card.querySelector('.likeImg');
  if (imgEl) {
    imgEl.dataset.recipeId = safeId;
    imgEl.src = filledHeart;
  }

  const linkEl = card.querySelector('a[href]');
  if (linkEl) {
    linkEl.href =
      safeId === '1'
        ? `${ASSET_PREFIX}recipes/recipe1.html`
        : `${ASSET_PREFIX}recipe.html?id=${encodeURIComponent(safeId)}`;
  }

  const titleEl =
    card.querySelector('.likehtmldivdish1text') ||
    card.querySelector('.likehtmldivdishtitle') ||
    card.querySelector('h1, h2, h3');

  const descEl =
    card.querySelector('.likehtmldivdish1desc') ||
    card.querySelector('.likehtmldivdishdesc') ||
    card.querySelector('.recipesmaindishestext') ||
    card.querySelector('.recipe-description') ||
    Array.from(card.querySelectorAll('p')).find(
      (p) => !p.closest('.likehtmldivdishinfo') && !p.closest('.likehtmldivdishinfo2')
    );

  const dishImg =
    card.querySelector('.likehtmldivdishimg1') ||
    card.querySelector('.photodish') ||
    card.querySelector('img:not(.likeImg)');

  const infoPs = card.querySelectorAll('.likehtmldivdishinfo p');
  const info2Ps = card.querySelectorAll('.likehtmldivdishinfo2 p');

  const titleText = data.title || data.name || `Рецепт #${safeId}`;
  const descriptionText = limitCardDescription(
    data.description ??
      data.short_description ??
      data.text ??
      data.summary ??
      ''
  );
  const imageSrc =
    safeId === '1'
      ? `${ASSET_PREFIX}img/Боул із куркою та кіноа.png`
      : resolveAssetPath(data.photo || data.image || data.image_url || 'img/Фото страви.png');

  if (titleEl) {
    titleEl.textContent = titleText;
  }
  if (descEl) {
    descEl.textContent = descriptionText;
  }
  if (dishImg) {
    dishImg.src = imageSrc;
    dishImg.alt = titleText;
  }

  if (infoPs[0] && (data.category || data.meal_type)) {
    infoPs[0].textContent = data.category || data.meal_type;
  }
  if (infoPs[1]) {
    const timeText = formatPrepTime(data.prep_time ?? data.cooking_time ?? data.time);
    if (timeText) infoPs[1].textContent = timeText;
  }
  if (info2Ps[0] && data.calories) {
    info2Ps[0].textContent = String(data.calories).includes('ккал')
      ? String(data.calories)
      : `${data.calories} ккал`;
  }
  if (info2Ps[1]) {
    if (data.carbs) {
      info2Ps[1].textContent = `${data.carbs}г вуглеводів`;
    } else if (data.bread_units) {
      info2Ps[1].textContent = String(data.bread_units).includes('ХО')
        ? String(data.bread_units)
        : `${data.bread_units} ХО`;
    }
  }
}

async function hydrateFavoritesPage(prefetchedMap = null) {
  const container = document.querySelector('.likehtmldivdishes');
  if (!container) return;

  if (!favoriteCardTemplate && container.firstElementChild) {
    favoriteCardTemplate = container.firstElementChild.cloneNode(true);
  }
  if (!favoriteCardTemplate) return;

  container.classList.toggle('has-scroll', favorites.length > 4);

  if (favorites.length === 0) {
    container.innerHTML = '';
    return;
  }

  const cached = readRecipesCache();
  const recipesMap = prefetchedMap || new Map();

  favorites.forEach((id) => {
    if (!recipesMap.has(id)) {
      if (id === '1') {
        recipesMap.set(id, getFixedFirstRecipe());
      } else if (cached[id]) {
        recipesMap.set(id, normalizeRecipeFromDb(cached[id], id));
      }
    }
  });

  const frag = document.createDocumentFragment();
  favorites.forEach((recipeId) => {
    const card = favoriteCardTemplate.cloneNode(true);
    fillFavoriteCard(card, recipeId, recipesMap.get(recipeId));
    frag.appendChild(card);
  });
  container.replaceChildren(frag);
  refreshAllHeartsState();

  const missingFavIds = favorites.filter((id) => !recipesMap.has(id));
  if (missingFavIds.length > 0) {
    await runWithConcurrency(missingFavIds, 6, async (id) => {
      const details = await fetchRecipeByIdFromBackend(id);
      if (details) {
        recipesMap.set(id, details);
        const card = container.querySelector(`[data-recipe-id="${id}"]`);
        if (card) fillFavoriteCard(card, id, details);
      }
    });
    refreshAllHeartsState();
  }
}

function checkMatchingFilterBoxes(containerSelector, targetValues) {
  const container = document.querySelector(containerSelector);
  if (!container || !targetValues.length) return false;
  const targets = targetValues.map(normalizeStr);
  let matchedAny = false;

  container.querySelectorAll('.categoriesfoodcontainer').forEach((row) => {
    const label = normalizeStr(row.querySelector('p')?.textContent || '');
    const cb = row.querySelector('.native-checkbox');
    if (cb && targets.some((t) => label === t || label.includes(t) || t.includes(label))) {
      cb.checked = true;
      matchedAny = true;
    }
  });

  return matchedAny;
}

function applyUrlFiltersToRecipesPage() {
  const params = new URLSearchParams(window.location.search);
  const mealParam = (params.get('meal') || params.get('meal_type') || '').trim();
  const categoryParam = (params.get('category') || '').trim();
  const searchParam = (params.get('search') || params.get('q') || '').trim();

  let applied = false;

  if (searchParam) {
    document.querySelectorAll('input[type="search"]').forEach((input) => {
      input.value = searchParam;
    });
    applied = true;
  }

  if (mealParam) {
    const matchedMeal = checkMatchingFilterBoxes('.categoriesfood2', [mealParam]);
    const matchedCat = !matchedMeal ? checkMatchingFilterBoxes('.categoriesfood1', [mealParam]) : false;
    if (matchedMeal || matchedCat) applied = true;
  }

  if (categoryParam) {
    const matchedCat = checkMatchingFilterBoxes('.categoriesfood1', [categoryParam]);
    const matchedMeal = !matchedCat ? checkMatchingFilterBoxes('.categoriesfood2', [categoryParam]) : false;
    if (matchedCat || matchedMeal) applied = true;
  }

  return applied;
}

document.addEventListener('click', async function (event) {
  const loginLink = event.target.closest('.top a.login, a.login');
  if (loginLink && isUserRegisteredOrLoggedIn()) {
    event.preventDefault();
    window.location.href = getAccountPagePath();
    return;
  }

  const categoryCardLink = event.target.closest('.categories-container a.category-card');
  if (categoryCardLink) {
    const meal = categoryCardLink.dataset.filterMeal || '';
    const category = categoryCardLink.dataset.filterCategory || '';
    const altText = (categoryCardLink.querySelector('img')?.alt || '').trim();

    const params = new URLSearchParams();
    if (meal) {
      params.set('meal', meal);
    } else if (category) {
      params.set('category', category);
    } else if (altText) {
      if (/десерт/i.test(altText)) {
        params.set('category', altText);
      } else {
        params.set('meal', altText);
      }
    }

    if ([...params.keys()].length > 0) {
      event.preventDefault();
      window.location.href = `${ASSET_PREFIX}recipes.html?${params.toString()}`;
      return;
    }
  }

  const heartEl = event.target.closest(LIKE_SELECTOR);
  if (heartEl) {
    event.preventDefault();
    event.stopPropagation();

    const recipeId = getRecipeIdForHeart(heartEl);
    if (!recipeId) return;

    const alreadyLiked = favorites.includes(recipeId);
    const nextLiked = !alreadyLiked;

    if (alreadyLiked) {
      saveFavorites(favorites.filter((id) => id !== recipeId));
      removeFavoriteAddedTimestamp(recipeId);
      adjustLikeDelta(recipeId, -1);
    } else {
      saveFavorites([...favorites, recipeId]);
      recordFavoriteAddedTimestamp(recipeId);
      adjustLikeDelta(recipeId, 1);
    }

    updateAllHeartsForRecipe(recipeId, nextLiked);
    syncFavoritesContainerState();
    renderPopularRecipesSection(popularRecipesPool);

    await syncFavoriteWithBackend(recipeId, nextLiked);
    return;
  }

  const card = event.target.closest('.recipe-card, .likehtmldivdishes > div[data-recipe-id]');
  if (card) {
    if (
      event.target.closest('.likepopular') ||
      event.target.closest('.likeImg') ||
      event.target.closest('.likepopular2') ||
      event.target.closest('.likepopular3') ||
      event.target.closest('[data-favorite-btn]')
    ) {
      return;
    }

    event.preventDefault();
    const recipeId = card.dataset.recipeId;
    await openRecipeFromBackend(recipeId);
  }
});

if (rememberBtn && checkboxImg) {
  rememberBtn.addEventListener('click', function () {
    if (checkboxImg.src.includes('Прапорець 2.png')) {
      checkboxImg.src = `${ASSET_PREFIX}img/Прапорець.png`;
    } else {
      checkboxImg.src = `${ASSET_PREFIX}img/Прапорець 2.png`;
    }
  });
}

function syncSearchInputs(sourceInput) {
  const value = sourceInput.value;
  document.querySelectorAll('input[type="search"]').forEach((input) => {
    if (input !== sourceInput && input.value !== value) {
      input.value = value;
    }
  });
}

function getSearchQueryFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return (params.get('search') ?? params.get('q') ?? '').trim();
}

window.addEventListener('scroll', function () {
  const header = document.querySelector('.top');
  if (!header) return;
  if (window.scrollY > 100) {
    header.classList.add('scrolled');
  } else {
    header.classList.remove('scrolled');
  }
});

window.addEventListener('storage', syncHeaderLoginLinks);

document.addEventListener('DOMContentLoaded', function () {
  syncHeaderLoginLinks();

  const goToCategoriesBtn = document.querySelector('.btn.btn-1');
  if (goToCategoriesBtn) {
    goToCategoriesBtn.addEventListener('click', function () {
      const targetElement = document.querySelector('header.categories');
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  const footerCategoriesBtn = document.querySelector('.categoriesbuttonmain');
  if (footerCategoriesBtn) {
    footerCategoriesBtn.addEventListener('click', function (e) {
      e.preventDefault();
      const targetElement = document.querySelector('header.categories');
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  const popularFooterBtn = document.querySelector('.popularindexhtml');
  if (popularFooterBtn) {
    popularFooterBtn.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollBy({ top: -300, left: 0, behavior: 'smooth' });
    });
  }

  const container = document.querySelector('.likehtmldivdishes');
  if (container && container.firstElementChild) {
    favoriteCardTemplate = container.firstElementChild.cloneNode(true);
  }

  refreshAllHeartsState();
  loadPopularRecipesSection();
  hydrateFavoritesPage().then(() => {
    loadFavoritesFromBackend().then((backendMap) => {
      if (backendMap) hydrateFavoritesPage(backendMap);
    });
  });

  const categoryButtons = document.querySelectorAll(
    '.likehtmldivtitlebutton1, .likehtmldivtitlebutton2, .likehtmldivtitlebutton3, .likehtmldivtitlebutton4'
  );
  categoryButtons.forEach((button) => {
    button.addEventListener('click', () => {
      categoryButtons.forEach((btn) => btn.classList.remove('active-category'));
      button.classList.add('active-category');
    });
  });

  const sortButton = document.querySelector('.likehtmldivtitlebutton5');
  const sortDropdown = document.getElementById('sortDropdown');
  const sortOptions = document.querySelectorAll('.sort-option');
  const sortCurrentText = sortButton?.querySelector('.sort-current-text');

  if (sortButton && sortDropdown) {
    sortButton.addEventListener('click', (e) => {
      e.stopPropagation();
      sortDropdown.classList.toggle('hidden1');
    });
  }

  sortOptions.forEach((option) => {
    option.addEventListener('click', (e) => {
      const selectedText = e.target.textContent.trim();
      if (sortCurrentText) {
        sortCurrentText.textContent = selectedText;
      }
      sortDropdown?.classList.add('hidden1');
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.sort-dropdown-container')) {
      sortDropdown?.classList.add('hidden1');
    }
  });

  const inputs = document.querySelectorAll('.photo-input');
  const uploadBox = document.getElementById('upload-box');
  const changeBox = document.getElementById('change-box');
  const previewContainer = document.getElementById('preview-container');
  const photoPreview = document.getElementById('photo-preview');
  const removeBtn = document.getElementById('remove-btn');

  if (removeBtn) {
    removeBtn.addEventListener('click', function () {
      inputs.forEach((input) => {
        input.value = '';
      });
      if (photoPreview) photoPreview.src = '';
      if (previewContainer) previewContainer.style.display = 'none';
      if (uploadBox) uploadBox.style.display = 'inline-block';
      if (changeBox) changeBox.style.display = 'none';
    });
  }

  const dishesContainer = document.querySelector('.recipesmaindishes');
  const paginationBox = document.querySelector('.recipesmaindishesbutton');

  const initialSearchFromUrl = getSearchQueryFromUrl();
  if (initialSearchFromUrl) {
    document.querySelectorAll('input[type="search"]').forEach((input) => {
      input.value = initialSearchFromUrl;
    });
  }

  if (!dishesContainer || !paginationBox) {
    document.querySelectorAll('input[type="search"]').forEach((input) => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const q = input.value.trim();
          const targetUrl = q
            ? `${ASSET_PREFIX}recipes.html?search=${encodeURIComponent(q)}`
            : `${ASSET_PREFIX}recipes.html`;
          window.location.href = targetUrl;
        }
      });
    });
    return;
  }

  const initialCards = Array.from(
    dishesContainer.querySelectorAll('[class^="recipesmaindishes"]:not(.recipesmaindishesbutton)')
  );
  const templateCard = initialCards[0]?.cloneNode(true);
  if (!templateCard) return;

  let currentPage = 1;
  let allRecipes = [getFixedFirstRecipe()];

  function getSelectedFilterLabels(selector) {
    const box = document.querySelector(selector);
    if (!box) return [];
    return Array.from(box.querySelectorAll('.categoriesfoodcontainer'))
      .filter((row) => row.querySelector('.native-checkbox')?.checked)
      .map((row) => row.querySelector('p')?.textContent?.trim() || '')
      .filter(Boolean);
  }

  function getActiveFilters() {
    const topSearch = document.querySelector('.top .search-box input[type="search"]')?.value || '';
    const mainSearch = document.querySelector('.search-box-recipes input[type="search"]')?.value || '';
    const search = (mainSearch || topSearch).trim().toLowerCase();

    return {
      search,
      categories: getSelectedFilterLabels('.categoriesfood1').map(normalizeStr),
      mealTypes: getSelectedFilterLabels('.categoriesfood2').map(normalizeStr),
      cookTimes: getSelectedFilterLabels('.categoriesfood3'),
      caloriesRanges: getSelectedFilterLabels('.categoriesfood4'),
      dietPrefs: getSelectedFilterLabels('.categoriesfood5').map(normalizeStr),
    };
  }

  function matchesCookTime(recipe, selectedLabels) {
    if (!selectedLabels.length) return true;
    const raw = recipe.prep_time ?? recipe.cooking_time ?? recipe.time ?? '';
    const minutes = Number(String(raw).replace(/[^\d.]/g, ''));
    if (!Number.isFinite(minutes) || minutes <= 0) return false;

    return selectedLabels.some((label) => {
      const l = normalizeStr(label);
      if (l.includes('до 15')) return minutes <= 15;
      if (l.includes('15-30')) return minutes >= 15 && minutes <= 30;
      if (l.includes('30-60')) return minutes >= 30 && minutes <= 60;
      if (l.includes('понад 60')) return minutes > 60;
      return true;
    });
  }

  function matchesCalories(recipe, selectedLabels) {
    if (!selectedLabels.length) return true;
    const kcal =
      typeof recipe.calories_num === 'number' && Number.isFinite(recipe.calories_num)
        ? recipe.calories_num
        : Number(String(recipe.calories ?? '').replace(/[^\d.]/g, ''));
    if (!Number.isFinite(kcal) || kcal <= 0) return false;

    return selectedLabels.some((label) => {
      const l = normalizeStr(label);
      if (l.includes('до 200')) return kcal <= 200;
      if (l.includes('200-300')) return kcal >= 200 && kcal <= 300;
      if (l.includes('300-400')) return kcal >= 300 && kcal <= 400;
      if (l.includes('понад 400')) return kcal > 400;
      return true;
    });
  }

  function matchesDietPrefs(recipe, selectedPrefs) {
    if (!selectedPrefs.length) return true;
    return selectedPrefs.every((pref) => {
      if (pref.includes('низькокалор')) return normalizeBool(recipe.is_low_calorie);
      if (pref.includes('глютен')) return normalizeBool(recipe.is_gluten_free);
      if (pref.includes('лактоз')) return normalizeBool(recipe.is_lactose_free);
      if (pref.includes('вегат')) return normalizeBool(recipe.is_vegetarian);
      return true;
    });
  }

  function matchesSearch(recipe, query) {
    if (!query) return true;
    const tokens = query.split(/\s+/).filter(Boolean);
    const hay = [
      recipe.title,
      recipe.description,
      typeof recipe.ingredients === 'string'
        ? recipe.ingredients
        : JSON.stringify(recipe.ingredients ?? ''),
      typeof recipe.steps === 'string'
        ? recipe.steps
        : JSON.stringify(recipe.steps ?? ''),
      recipe.category,
      recipe.meal_type,
      recipe.difficulty,
    ]
      .map((v) => String(v ?? '').toLowerCase())
      .join(' ');

    return tokens.every((token) => hay.includes(token));
  }

  function getFilteredRecipes() {
    const filters = getActiveFilters();
    return allRecipes.filter((recipe) => {
      if (!matchesSearch(recipe, filters.search)) return false;
      if (filters.categories.length > 0) {
        const recCat = normalizeStr(recipe.category);
        const recMeal = normalizeStr(recipe.meal_type);
        if (!filters.categories.includes(recCat) && !filters.categories.includes(recMeal)) {
          return false;
        }
      }
      if (filters.mealTypes.length > 0) {
        const recMeal = normalizeStr(recipe.meal_type);
        const recCat = normalizeStr(recipe.category);
        if (!filters.mealTypes.includes(recMeal) && !filters.mealTypes.includes(recCat)) {
          return false;
        }
      }
      if (!matchesCookTime(recipe, filters.cookTimes)) return false;
      if (!matchesCalories(recipe, filters.caloriesRanges)) return false;
      if (!matchesDietPrefs(recipe, filters.dietPrefs)) return false;
      return true;
    });
  }

  function buildOrderedRecipes(rawItems) {
    const fixedFirst = getFixedFirstRecipe();
    const otherRecipes = [];
    const seenIds = new Set(['1']);

    (Array.isArray(rawItems) ? rawItems : []).forEach((item, idx) => {
      const fallbackId = item?.id ?? item?.recipe_id ?? (idx + 1);
      const norm = normalizeRecipeFromDb(item, fallbackId);
      if (norm && String(norm.id) !== '1' && !seenIds.has(String(norm.id))) {
        seenIds.add(String(norm.id));
        otherRecipes.push(norm);
      }
    });

    return [fixedFirst, ...otherRecipes];
  }

  function persistRecipesCache(list) {
    const freshCache = {};
    list.forEach((rec) => {
      if (String(rec.id) !== '1') {
        freshCache[String(rec.id)] = rec;
      }
    });
    localStorage.setItem(RECIPES_CACHE_KEY, JSON.stringify(freshCache));
  }

  async function loadAllRecipes() {
    const cachedMap = readRecipesCache();
    const cachedList = Object.values(cachedMap).filter((r) => String(r?.id) !== '1');
    if (cachedList.length > 0) {
      allRecipes = buildOrderedRecipes(cachedList);
      renderPage(currentPage);
    } else {
      renderPage(currentPage);
    }

    try {
      const res = await fetchWithTimeout(`${API_URL}/recipes/`, {}, 5000);
      if (!res.ok) return;

      const data = await res.json();
      const raw = Array.isArray(data) ? data : (data.recipes ?? data.items ?? data.data ?? []);

      allRecipes = buildOrderedRecipes(raw);
      persistRecipesCache(allRecipes);
      renderPage(currentPage);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error('Не вдалося завантажити список рецептів з бекенду:', err);
      }
    }
  }

  function buildCardElement(recipe, globalIndex, slotIndex = 0) {
    const card = templateCard.cloneNode(true);
    const sequentialNumber = globalIndex + 1;
    const recipeId = String(recipe.id ?? sequentialNumber);
    const isFixedFirst = Boolean(recipe._isFixedFirst || recipeId === '1');

    const visualSlot = (slotIndex % CARDS_PER_PAGE) + 1;
    card.className = `recipesmaindishes${visualSlot}`;
    card.dataset.recipeId = recipeId;

    const photo = card.querySelector('.photodish');
    if (photo && recipe.image) {
      photo.src = isFixedFirst
        ? `${ASSET_PREFIX}img/Боул із куркою та кіноа.png`
        : resolveAssetPath(recipe.image);
      photo.alt = recipe.title || '';
      photo.loading = globalIndex < CARDS_PER_PAGE ? 'eager' : 'lazy';
      photo.decoding = 'async';
    }

    const titleEl = card.querySelector('h1');
    if (titleEl && recipe.title) {
      titleEl.textContent = recipe.title;
    }

    const descEl = card.querySelector('.recipesmaindishestext');
    if (descEl) {
      descEl.textContent = limitCardDescription(recipe.description || '');
    }

    const infoPs = card.querySelectorAll('.recipe-info p');
    if (infoPs[0]) {
      const timeVal = formatPrepTime(recipe.prep_time ?? recipe.cooking_time ?? recipe.time);
      if (timeVal) {
        infoPs[0].innerHTML = `<img src="${ASSET_PREFIX}img/clock-3.png" alt="іконка">${timeVal}`;
      }
    }
    if (infoPs[1] && recipe.calories) {
      infoPs[1].innerHTML = `<img src="${ASSET_PREFIX}img/flame.png" alt="іконка">${recipe.calories}`;
    }
    if (infoPs[2] && recipe.bread_units) {
      infoPs[2].innerHTML = `<img src="${ASSET_PREFIX}img/wheat.png" alt="іконка">${recipe.bread_units}`;
    }

    const likeImg = card.querySelector('.likeImg');
    if (likeImg) {
      likeImg.dataset.recipeId = recipeId;
    }

    const openLink = card.querySelector('a.openrecipe');
    if (openLink) {
      openLink.href = isFixedFirst
        ? `${ASSET_PREFIX}recipes/recipe1.html`
        : `${ASSET_PREFIX}recipe.html?id=${encodeURIComponent(recipeId)}`;
    }

    return card;
  }

  function renderPage(page) {
    const filteredList = getFilteredRecipes();
    const totalPages = Math.max(1, Math.ceil(filteredList.length / CARDS_PER_PAGE));
    currentPage = Math.min(Math.max(1, page), totalPages);

    const startIdx = (currentPage - 1) * CARDS_PER_PAGE;
    const pageItems = filteredList.slice(startIdx, startIdx + CARDS_PER_PAGE);

    const frag = document.createDocumentFragment();

    if (pageItems.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'no-recipes-found';
      emptyMsg.textContent = '';
      frag.appendChild(emptyMsg);
    } else {
      pageItems.forEach((recipe, idx) => {
        frag.appendChild(buildCardElement(recipe, startIdx + idx, idx));
      });
    }

    Array.from(dishesContainer.children).forEach((child) => {
      if (child !== paginationBox) {
        child.remove();
      }
    });
    dishesContainer.insertBefore(frag, paginationBox);

    const pageBtns = Array.from(
      paginationBox.querySelectorAll(
        '.recipesmaindishesbutton1, .recipesmaindishesbutton2, .recipesmaindishesbutton3'
      )
    );
    const pagesPerGroup = pageBtns.length || 3;
    const groupIndex = Math.floor((currentPage - 1) / pagesPerGroup);
    const startPage = groupIndex * pagesPerGroup + 1;

    pageBtns.forEach((btn, idx) => {
      const pageNum = startPage + idx;
      if (pageNum <= totalPages) {
        btn.style.display = '';
        btn.textContent = String(pageNum);
        btn.dataset.page = String(pageNum);
        btn.classList.toggle('active-page', pageNum === currentPage);
      } else {
        btn.style.display = 'none';
        delete btn.dataset.page;
        btn.classList.remove('active-page');
      }
    });

    if (paginationBox.style) {
      paginationBox.style.display = filteredList.length > CARDS_PER_PAGE ? '' : 'none';
    }

    refreshAllHeartsState();
  }

  document.querySelector('.apply-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    renderPage(1);
  });

  document.querySelectorAll('.filter-recipes .native-checkbox').forEach((cb) => {
    cb.addEventListener('change', () => renderPage(1));
  });

  document.querySelectorAll('input[type="search"]').forEach((input) => {
    input.addEventListener('input', () => {
      syncSearchInputs(input);
      renderPage(1);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        syncSearchInputs(input);
        renderPage(1);
      }
    });
  });

  document.querySelector('.filtersclear')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.native-checkbox').forEach((cb) => {
      cb.checked = false;
    });
    document.querySelectorAll('input[type="search"]').forEach((input) => {
      input.value = '';
    });
    renderPage(1);
  });

  const btnPrev = paginationBox.querySelector('.chevronleft');
  const btnNext = paginationBox.querySelector('.chevronright');

  paginationBox
    .querySelectorAll('.recipesmaindishesbutton1, .recipesmaindishesbutton2, .recipesmaindishesbutton3')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetPage = Number(btn.dataset.page);
        if (Number.isFinite(targetPage) && targetPage >= 1) {
          renderPage(targetPage);
        }
      });
    });

  btnPrev?.addEventListener('click', () => {
    if (currentPage > 1) renderPage(currentPage - 1);
  });

  btnNext?.addEventListener('click', () => {
    const filteredList = getFilteredRecipes();
    const totalPages = Math.max(1, Math.ceil(filteredList.length / CARDS_PER_PAGE));
    if (currentPage < totalPages) renderPage(currentPage + 1);
  });

  applyUrlFiltersToRecipesPage();
  loadAllRecipes();
});

function saveUserToDb(user) {
  if (!user || !user.email) return user;
  const emailLower = String(user.email).trim().toLowerCase();
  const db = readUsersDb();
  const existingIdx = db.findIndex((u) => String(u.email).trim().toLowerCase() === emailLower);
  const prevUser = existingIdx >= 0 ? db[existingIdx] : {};
  const nextPassword =
    user.password !== undefined && String(user.password) !== ''
      ? String(user.password)
      : String(prevUser.password ?? '');

  const normalizedUser = {
    ...prevUser,
    ...user,
    id: String(
      user.id ||
        prevUser.id ||
        `user-${btoa(unescape(encodeURIComponent(emailLower))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || Date.now()}`
    ),
    email: String(user.email).trim(),
    password: nextPassword,
    remember: user.remember !== undefined ? Boolean(user.remember) : Boolean(prevUser.remember),
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    db[existingIdx] = normalizedUser;
  } else {
    db.push(normalizedUser);
  }
  localStorage.setItem(USERS_DB_KEY, JSON.stringify(db));
  return normalizedUser;
}

function isUserRegisteredOrLoggedIn() {
  try {
    const session = readAccountSession();
    if (session && (session.email || session.id)) return true;

    const userId = localStorage.getItem('userId') || localStorage.getItem('user_id');
    return Boolean(userId && userId !== 'demo-user');
  } catch (_) {
    return false;
  }
}
