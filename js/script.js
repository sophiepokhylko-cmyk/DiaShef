const API_URL = 'https://recipe-app-backend-6l3r.onrender.com';

const isInSubfolder = /\/(index|recipes|SignLog)\/[^/]+\.html$/i.test(window.location.pathname);
const ASSET_PREFIX = isInSubfolder ? '../' : '';

const emptyHeart = `${ASSET_PREFIX}img/уподобане 1.png`;
const filledHeart = `${ASSET_PREFIX}img/уподобане заповнене.png`;
const STORAGE_KEY = 'diaShefFavorites';
const RECIPES_CACHE_KEY = 'diaShefRecipesById';
const MAX_CARD_DESC_LENGTH = 50;

const LIKE_SELECTOR = '.likeImg, .likepopular2, .likepopular3, [data-favorite-btn]';
const rememberBtn = document.getElementById('remember-btn');
const checkboxImg = document.getElementById('checkbox-img');

let favorites = (JSON.parse(localStorage.getItem(STORAGE_KEY)) || []).map(String);
let favoriteCardTemplate = null;

function limitCardDescription(text, maxLen = MAX_CARD_DESC_LENGTH) {
  const clean = String(text ?? '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trimEnd()}...`;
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

async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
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
  return localStorage.getItem('userId') || localStorage.getItem('user_id') || 'demo-user';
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
  const id = String(recipeId);
  if (id === '1') return;
  const cache = readRecipesCache();
  cache[id] = { ...(cache[id] || {}), ...recipe, id };
  localStorage.setItem(RECIPES_CACHE_KEY, JSON.stringify(cache));
}

function formatPrepTime(val) {
  if (val === undefined || val === null) return '';
  const str = String(val).trim();
  if (!str) return '';
  if (/хв|год|min/i.test(str)) return str;
  return `${str} хв`;
}

function normalizeRecipeFromDb(rawItem, fallbackId = null) {
  if (!rawItem || typeof rawItem !== 'object') return null;

  const id = String(
    rawItem.id ?? rawItem.recipe_id ?? rawItem.recipeId ?? fallbackId ?? ''
  ).trim();
  if (!id) return null;

  const title =
    rawItem.title ??
    rawItem.name ??
    rawItem.dish_name ??
    rawItem.recipe_title ??
    'Боул із куркою та кіноа';

  const description =
    rawItem.description ??
    rawItem.short_description ??
    rawItem.text ??
    rawItem.summary ??
    rawItem.content ??
    'Легка, корисна та ситна страва, яка чудово....';

  const image =
    rawItem.image ??
    rawItem.image_url ??
    rawItem.photo ??
    rawItem.img ??
    'img/Боул із куркою та кіноа.png';

  const prepTimeNum = Number(
    String(rawItem.prep_time ?? rawItem.cooking_time ?? rawItem.time ?? rawItem.cook_time ?? '').replace(
      /[^\d.]/g,
      ''
    )
  );
  const cooking_time = formatPrepTime(
    rawItem.prep_time ?? rawItem.cooking_time ?? rawItem.time ?? rawItem.cook_time
  );

  const caloriesNum = Number(String(rawItem.calories ?? rawItem.kcal ?? '').replace(/[^\d.]/g, ''));
  const calories = rawItem.calories ?? rawItem.kcal ?? '420 ккал';

  const bread_units = rawItem.bread_units ?? rawItem.carbs ?? rawItem.xe ?? '1,5 ХО';

  return {
    ...rawItem,
    id,
    title: String(title),
    description: String(description),
    image: String(image),
    prep_time: Number.isFinite(prepTimeNum) ? prepTimeNum : rawItem.prep_time,
    cooking_time,
    calories: String(calories).includes('ккал') ? String(calories) : `${calories} ккал`,
    calories_num: Number.isFinite(caloriesNum) ? caloriesNum : null,
    bread_units:
      String(bread_units).includes('ХО') || String(bread_units).includes('вуглеводів')
        ? String(bread_units)
        : `${bread_units} ХО`,
    category: rawItem.category ?? '',
    meal_type: rawItem.meal_type ?? '',
    difficulty: rawItem.difficulty ?? '',
    servings: rawItem.servings ?? 1,
    is_low_calorie: normalizeBool(rawItem.is_low_calorie),
    is_gluten_free: normalizeBool(rawItem.is_gluten_free),
    is_lactose_free: normalizeBool(rawItem.is_lactose_free),
    is_vegetarian: normalizeBool(rawItem.is_vegetarian),
  };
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
      6000
    );
    if (!res.ok) return null;

    const data = await res.json();
    const rawList = Array.isArray(data) ? data : (data.favorites ?? data.items ?? []);
    const ids = [];
    const recipesMap = new Map();

    rawList.forEach((item) => {
      const rawId =
        typeof item === 'object' && item !== null
          ? (item.recipe_id ?? item.recipeId ?? item.id ?? '')
          : item;
      const id = String(rawId ?? '').trim();

      if (id) {
        ids.push(id);
        if (typeof item === 'object' && item !== null) {
          const normalized = normalizeRecipeFromDb(item, id);
          if (normalized) {
            recipesMap.set(id, normalized);
            saveRecipeToCache(id, normalized);
          }
        }
      }
    });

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

  const cachedSession = sessionStorage.getItem(`recipe_${recipeId}`);
  const cachedLocal = readRecipesCache()[String(recipeId)];
  if (!cachedSession && !cachedLocal) {
    try {
      const response = await fetchWithTimeout(
        `${API_URL}/recipes/${encodeURIComponent(recipeId)}`,
        {},
        3500
      );
      if (response.ok) {
        const recipeData = await response.json();
        sessionStorage.setItem(`recipe_${recipeId}`, JSON.stringify(recipeData));
        const normalized = normalizeRecipeFromDb(recipeData, recipeId);
        if (normalized) saveRecipeToCache(recipeId, normalized);
      }
    } catch (_) {}
  }

  window.location.href = `${ASSET_PREFIX}recipe.html?id=${encodeURIComponent(recipeId)}`;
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

async function fetchRecipeDetails(recipeId) {
  const safeId = String(recipeId);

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

  try {
    const res = await fetchWithTimeout(
      `${API_URL}/recipes/${encodeURIComponent(safeId)}`,
      {},
      6000
    );
    if (res.ok) {
      const recipe = await res.json();
      sessionStorage.setItem(`recipe_${safeId}`, JSON.stringify(recipe));
      const normalized = normalizeRecipeFromDb(recipe, safeId);
      if (normalized) {
        saveRecipeToCache(safeId, normalized);
        return normalized;
      }
    }
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.error(`Помилка завантаження рецепта ${safeId}:`, err);
    }
  }
  return null;
}

function fillFavoriteCard(card, recipeId, recipe) {
  const safeId = String(recipeId);
  const data = recipe || readRecipesCache()[safeId] || {};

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
    linkEl.href = `${ASSET_PREFIX}recipe.html?id=${encodeURIComponent(safeId)}`;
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

  const titleText = data.title || data.name || 'Боул із куркою та кіноа';
  const descriptionText = limitCardDescription(
    data.description ??
      data.short_description ??
      data.text ??
      data.summary ??
      'Легка, корисна та ситна страва, яка чудово....'
  );
  const imageSrc = resolveAssetPath(
    data.image || data.image_url || data.photo || 'img/Боул із куркою та кіноа.png'
  );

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
  if (info2Ps[0]) {
    const kcal = data.calories || data.kcal || '420';
    info2Ps[0].textContent = String(kcal).includes('ккал') ? String(kcal) : `${kcal} ккал`;
  }
  if (info2Ps[1]) {
    if (data.carbs) {
      info2Ps[1].textContent = `${data.carbs}г вуглеводів`;
    } else {
      const bu = data.bread_units || '1,5';
      info2Ps[1].textContent = String(bu).includes('ХО') ? String(bu) : `${bu} ХО`;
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
    container.innerHTML = '<p>У вас поки немає вподобаних рецептів.</p>';
    return;
  }

  const localCache = readRecipesCache();
  const recipesMap = prefetchedMap || new Map();

  favorites.forEach((id) => {
    if (!recipesMap.has(id) && localCache[id]) {
      recipesMap.set(id, normalizeRecipeFromDb(localCache[id], id));
    }
  });

  const missingFavIds = favorites.filter((id) => !recipesMap.has(id));
  if (missingFavIds.length > 0) {
    await runWithConcurrency(missingFavIds, 4, async (id) => {
      const details = await fetchRecipeDetails(id);
      if (details) recipesMap.set(id, details);
    });
  }

  const frag = document.createDocumentFragment();
  favorites.forEach((recipeId) => {
    const card = favoriteCardTemplate.cloneNode(true);
    fillFavoriteCard(card, recipeId, recipesMap.get(recipeId));
    frag.appendChild(card);
  });
  container.replaceChildren(frag);

  refreshAllHeartsState();
}

document.addEventListener('click', async function (event) {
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
    } else {
      saveFavorites([...favorites, recipeId]);
    }

    updateAllHeartsForRecipe(recipeId, nextLiked);
    syncFavoritesContainerState();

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

document.addEventListener('DOMContentLoaded', async function () {
  const container = document.querySelector('.likehtmldivdishes');
  if (container && container.firstElementChild) {
    favoriteCardTemplate = container.firstElementChild.cloneNode(true);
  }

  refreshAllHeartsState();
  await hydrateFavoritesPage();

  loadFavoritesFromBackend().then((backendMap) => {
    if (backendMap) hydrateFavoritesPage(backendMap);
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

  const PER_PAGE = 6;

  const dishesContainer = document.querySelector('.recipesmaindishes');
  const paginationBox = document.querySelector('.recipesmaindishesbutton');
  if (!dishesContainer || !paginationBox) return;

  const initialCards = Array.from(
    dishesContainer.querySelectorAll('[class^="recipesmaindishes"]:not(.recipesmaindishesbutton)')
  );
  const templateCard = initialCards[0]?.cloneNode(true);
  if (!templateCard) return;

  let currentPage = 1;
  let allRecipes = [];

  function getDefaultFirstRecipe() {
    const first = initialCards[0];
    const infoTexts = Array.from(first?.querySelectorAll('.recipe-info p') || []).map((p) =>
      p.textContent.trim()
    );
    return {
      id: '1',
      title: first?.querySelector('h1')?.textContent?.trim() || 'Боул із куркою та кіноа',
      description: limitCardDescription(
        first?.querySelector('.recipesmaindishestext')?.textContent?.trim() ||
          'Легка, корисна та ситна страва, яка чудово....'
      ),
      image: first?.querySelector('.photodish')?.getAttribute('src') || 'img/Боул із куркою та кіноа.png',
      prep_time: 35,
      cooking_time: infoTexts[0] || '35 хв',
      calories: infoTexts[1] || '420 ккал',
      calories_num: 420,
      bread_units: infoTexts[2] || '1,5 ХО',
      category: 'Основні страви',
      meal_type: 'Обід',
      is_low_calorie: false,
      is_gluten_free: true,
      is_lactose_free: true,
      is_vegetarian: false,
      _isFixedFirst: true,
    };
  }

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
    const hay = [
      recipe.title,
      recipe.description,
      recipe.ingredients,
      recipe.steps,
      recipe.category,
      recipe.meal_type,
      recipe.difficulty,
    ]
      .map((v) => String(v ?? '').toLowerCase())
      .join(' ');
    return hay.includes(query);
  }

  function getFilteredRecipes() {
    const filters = getActiveFilters();
    return allRecipes.filter((recipe) => {
      if (!matchesSearch(recipe, filters.search)) return false;
      if (filters.categories.length > 0 && !filters.categories.includes(normalizeStr(recipe.category))) {
        return false;
      }
      if (filters.mealTypes.length > 0 && !filters.mealTypes.includes(normalizeStr(recipe.meal_type))) {
        return false;
      }
      if (!matchesCookTime(recipe, filters.cookTimes)) return false;
      if (!matchesCalories(recipe, filters.caloriesRanges)) return false;
      if (!matchesDietPrefs(recipe, filters.dietPrefs)) return false;
      return true;
    });
  }

  function buildOrderedRecipes(rawItems) {
    const defaultFirst = getDefaultFirstRecipe();
    const cachedMap = readRecipesCache();

    const normalizedList = (Array.isArray(rawItems) ? rawItems : [])
      .map((item, idx) => {
        const fallbackId = item?.id ?? item?.recipe_id ?? (idx + 1);
        return normalizeRecipeFromDb(item, fallbackId);
      })
      .filter(Boolean);

    const otherRecipes = [];
    const seenIds = new Set(['1']);

    Object.values(cachedMap).forEach((rec) => {
      const norm = normalizeRecipeFromDb(rec, rec?.id);
      if (norm && norm.id !== '1' && !seenIds.has(String(norm.id))) {
        seenIds.add(String(norm.id));
        otherRecipes.push(norm);
      }
    });

    normalizedList.forEach((rec) => {
      const rid = String(rec.id);
      if (rid !== '1') {
        const existingIdx = otherRecipes.findIndex((r) => String(r.id) === rid);
        if (existingIdx >= 0) {
          otherRecipes[existingIdx] = rec;
        } else {
          seenIds.add(rid);
          otherRecipes.push(rec);
        }
      }
    });

    return [defaultFirst, ...otherRecipes];
  }

  async function loadAllRecipes() {
    const cachedMap = readRecipesCache();
    const initialList = Object.values(cachedMap);

    allRecipes = buildOrderedRecipes(initialList);
    renderPage(currentPage);

    try {
      const res = await fetchWithTimeout(`${API_URL}/recipes/`, {}, 6500);
      if (res.ok) {
        const data = await res.json();
        const raw = Array.isArray(data) ? data : (data.recipes ?? data.items ?? data.data ?? []);

        const freshCache = {};
        raw.forEach((item, idx) => {
          const id = String(item?.id ?? item?.recipe_id ?? (idx + 1));
          if (id === '1') return;
          const normalized = normalizeRecipeFromDb(item, id);
          if (normalized) {
            freshCache[id] = normalized;
          }
        });

        localStorage.setItem(RECIPES_CACHE_KEY, JSON.stringify(freshCache));
        allRecipes = buildOrderedRecipes(raw);
        renderPage(currentPage);
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error('Не вдалося завантажити список рецептів з бекенду:', err);
      }
    }
  }

  function buildCardElement(recipe, globalIndex) {
    const card = templateCard.cloneNode(true);
    const sequentialNumber = globalIndex + 1;
    const recipeId = String(recipe.id ?? sequentialNumber);
    const isFixedFirst = Boolean(recipe._isFixedFirst || recipeId === '1');

    card.className = `recipesmaindishes${sequentialNumber}`;
    card.dataset.recipeId = recipeId;

    const photo = card.querySelector('.photodish');
    if (photo && recipe.image) {
      photo.src = isFixedFirst ? `${ASSET_PREFIX}img/Боул із куркою та кіноа.png` : resolveAssetPath(recipe.image);
      photo.alt = recipe.title || '';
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
    const totalPages = Math.max(1, Math.ceil(filteredList.length / PER_PAGE));
    currentPage = Math.min(Math.max(1, page), totalPages);

    const startIdx = (currentPage - 1) * PER_PAGE;
    const pageItems = filteredList.slice(startIdx, startIdx + PER_PAGE);

    const frag = document.createDocumentFragment();
    pageItems.forEach((recipe, idx) => {
      frag.appendChild(buildCardElement(recipe, startIdx + idx));
    });

    Array.from(dishesContainer.children).forEach((child) => {
      if (child !== paginationBox) {
        child.remove();
      }
    });
    dishesContainer.insertBefore(frag, paginationBox);

    const pageBtns = paginationBox.querySelectorAll(
      '.recipesmaindishesbutton1, .recipesmaindishesbutton2, .recipesmaindishesbutton3'
    );
    pageBtns.forEach((btn, idx) => {
      const pageNum = idx + 1;
      btn.style.display = pageNum <= totalPages ? '' : 'none';
      btn.classList.toggle('active-page', pageNum === currentPage);
    });

    if (paginationBox.style) {
      paginationBox.style.display = filteredList.length > PER_PAGE ? '' : 'none';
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
    input.addEventListener('input', () => renderPage(1));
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

  const btnPage1 = paginationBox.querySelector('.recipesmaindishesbutton1');
  const btnPage2 = paginationBox.querySelector('.recipesmaindishesbutton2');
  const btnPage3 = paginationBox.querySelector('.recipesmaindishesbutton3');
  const btnPrev = paginationBox.querySelector('.chevronleft');
  const btnNext = paginationBox.querySelector('.chevronright');

  btnPage1?.addEventListener('click', () => renderPage(1));
  btnPage2?.addEventListener('click', () => renderPage(2));
  btnPage3?.addEventListener('click', () => renderPage(3));

  btnPrev?.addEventListener('click', () => {
    if (currentPage > 1) renderPage(currentPage - 1);
  });

  btnNext?.addEventListener('click', () => {
    const filteredList = getFilteredRecipes();
    const totalPages = Math.max(1, Math.ceil(filteredList.length / PER_PAGE));
    if (currentPage < totalPages) renderPage(currentPage + 1);
  });

  loadAllRecipes();
});