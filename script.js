// ===== API (ключи не нужны) =====
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const WIKI_URL = "https://ru.wikipedia.org/api/rest_v1/page/summary/";

// ===== Элементы =====
const form = document.getElementById("search-form");
const input = document.getElementById("city-input");
const geoBtn = document.getElementById("geo-btn");
const statusEl = document.getElementById("status");
const weatherEl = document.getElementById("weather");
const favList = document.getElementById("favorites-list");
const favCheckbox = document.getElementById("fav-checkbox");

let currentCity = null; // {name, country, lat, lon}

// ===== Иконки (SVG) =====
const ICONS = {
  "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  "cloud": '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  "cloud-sun": '<path d="M12 2v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/><path d="M15.947 12.65a4 4 0 0 0-5.925-4.128"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>',
  "fog": '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 17H7"/><path d="M17 21H9"/>',
  "rain": '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 14v6"/><path d="M8 14v6"/><path d="M12 16v6"/>',
  "snow": '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M8 15h.01"/><path d="M8 19h.01"/><path d="M12 17h.01"/><path d="M12 21h.01"/><path d="M16 15h.01"/><path d="M16 19h.01"/>',
  "thunder": '<path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"/><path d="m13 12-3 5h4l-3 5"/>',
  "umbrella": '<path d="M22 12a10.06 10.06 1 0 0-20 0Z"/><path d="M12 12v8a2 2 0 0 0 4 0"/><path d="M12 2v1"/>',
  "wind": '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
  "shirt": '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  "thermometer": '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
  "pin": '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  "star": '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>'
};

function svg(name) {
  return `<svg class="ic ic-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}

// ===== Коды погоды -> текст и иконка =====
function weatherInfo(code) {
  if (code === 0) return ["Ясно", "sun"];
  if (code <= 2) return ["Малооблачно", "cloud-sun"];
  if (code === 3) return ["Пасмурно", "cloud"];
  if (code <= 48) return ["Туман", "fog"];
  if (code <= 57) return ["Морось", "rain"];
  if (code <= 67) return ["Дождь", "rain"];
  if (code <= 77) return ["Снег", "snow"];
  if (code <= 82) return ["Ливень", "rain"];
  if (code <= 86) return ["Снегопад", "snow"];
  return ["Гроза", "thunder"];
}

// ===== Вспомогательные функции =====
function showStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.className = "status" + (isError ? " error" : "");
  statusEl.hidden = false;
}
function hideStatus() { statusEl.hidden = true; }

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Ошибка сети: " + res.status);
  return res.json();
}

// ===== 1. Поиск города =====
async function searchCity(query) {
  const data = await fetchJSON(
    `${GEO_URL}?name=${encodeURIComponent(query)}&count=1&language=ru`
  );
  if (!data.results || !data.results.length) throw new Error("Город не найден");
  const r = data.results[0];
  return { name: r.name, country: r.country || "", lat: r.latitude, lon: r.longitude };
}

// ===== 2. Получение погоды =====
async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto",
    forecast_days: 5
  });
  return fetchJSON(`${WEATHER_URL}?${params}`);
}

// ===== ФУНКЦИЯ 1: подсказка что надеть / брать ли зонт =====
function buildAdvice(current, daily) {
  const feels = current.apparent_temperature;
  const wind = current.wind_speed_10m;
  const code = current.weather_code;
  const rainChance = daily.precipitation_probability_max[0] || 0;
  const tips = [];

  // одежда
  if (feels <= -15) tips.push({ icon: "shirt", text: "Очень холодно: пуховик, шапка, шарф, перчатки и тёплая обувь." });
  else if (feels <= -5) tips.push({ icon: "shirt", text: "Холодно: зимняя куртка, шапка и перчатки." });
  else if (feels <= 5) tips.push({ icon: "shirt", text: "Прохладно: тёплая куртка и шарф." });
  else if (feels <= 15) tips.push({ icon: "shirt", text: "Свежо: лёгкая куртка или толстовка." });
  else if (feels <= 24) tips.push({ icon: "shirt", text: "Комфортно: футболка и лёгкая кофта на вечер." });
  else if (feels <= 31) tips.push({ icon: "thermometer", text: "Тепло: лёгкая одежда, шорты, головной убор." });
  else tips.push({ icon: "thermometer", text: "Жарко: максимально лёгкая одежда, пейте больше воды." });

  // зонт
  const isRain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  const isSnow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  if (isRain || current.precipitation > 0) tips.push({ icon: "umbrella", text: "Идёт дождь: обязательно возьмите зонт." });
  else if (rainChance >= 50) tips.push({ icon: "umbrella", text: `Вероятность осадков ${rainChance}%: лучше взять зонт.` });
  else if (isSnow) tips.push({ icon: "snow", text: "Идёт снег: наденьте непромокаемую обувь." });
  else tips.push({ icon: "umbrella", text: "Зонт не нужен." });

  // ветер и солнце
  if (wind >= 10) tips.push({ icon: "wind", text: "Сильный ветер: подойдёт ветровка." });
  if (code <= 1 && feels > 20) tips.push({ icon: "sun", text: "Солнечно: пригодятся солнцезащитные очки и крем от солнца." });

  return tips;
}

// ===== ФУНКЦИЯ 2: изображение города (Wikipedia API) =====
async function loadCityImage(cityName) {
  const img = document.getElementById("city-img");
  img.hidden = true;
  try {
    const data = await fetchJSON(WIKI_URL + encodeURIComponent(cityName));
    const src = (data.originalimage && data.originalimage.source) ||
                (data.thumbnail && data.thumbnail.source);
    if (!src) return;
    img.onload = () => { img.hidden = false; };
    img.src = src;
    img.alt = "Фото: " + cityName;
  } catch {
    // фото не нашлось — останется градиентный фон
  }
}

// ===== ФУНКЦИЯ 3: избранное (localStorage) =====
function getFavorites() {
  try { return JSON.parse(localStorage.getItem("favorites")) || []; }
  catch { return []; }
}
function saveFavorites(list) {
  localStorage.setItem("favorites", JSON.stringify(list));
}
function isFavorite(city) {
  return getFavorites().some(f => f.lat === city.lat && f.lon === city.lon);
}
function toggleFavorite(city) {
  let list = getFavorites();
  if (isFavorite(city)) list = list.filter(f => !(f.lat === city.lat && f.lon === city.lon));
  else list.push(city);
  saveFavorites(list);
  renderFavorites();
}
function renderFavorites() {
  const list = getFavorites();
  favList.innerHTML = "";
  if (!list.length) {
    favList.innerHTML = '<span class="muted">Пока пусто</span>';
    return;
  }
  list.forEach(city => {
    const chip = document.createElement("div");
    chip.className = "chip";
    chip.innerHTML = `<span>${city.name}</span><button title="Удалить" aria-label="Удалить">×</button>`;
    chip.querySelector("span").addEventListener("click", () => showCity(city));
    chip.querySelector("button").addEventListener("click", e => {
      e.stopPropagation();
      saveFavorites(getFavorites().filter(f => !(f.lat === city.lat && f.lon === city.lon)));
      renderFavorites();
      if (currentCity && currentCity.lat === city.lat && currentCity.lon === city.lon) {
        favCheckbox.checked = false;
      }
    });
    favList.appendChild(chip);
  });
}
favCheckbox.addEventListener("change", () => {
  if (currentCity) toggleFavorite(currentCity);
});

// ===== Отрисовка =====
function render(city, data) {
  const c = data.current;
  const d = data.daily;
  const [text, icon] = weatherInfo(c.weather_code);

  document.getElementById("city-name").textContent = city.name;
  document.getElementById("city-country").textContent = city.country;
  document.getElementById("temp").textContent = Math.round(c.temperature_2m) + "°C";
  document.getElementById("desc").textContent = text;
  document.getElementById("icon").innerHTML = svg(icon);
  document.getElementById("feels").textContent = Math.round(c.apparent_temperature) + "°C";
  document.getElementById("humidity").textContent = c.relative_humidity_2m + "%";
  document.getElementById("wind").textContent = c.wind_speed_10m + " м/с";
  document.getElementById("precip").textContent = c.precipitation + " мм";

  // подсказка
  const adviceList = document.getElementById("advice-list");
  adviceList.innerHTML = "";
  buildAdvice(c, d).forEach(t => {
    const li = document.createElement("li");
    li.innerHTML = svg(t.icon) + "<span>" + t.text + "</span>";
    adviceList.appendChild(li);
  });

  // прогноз
  const forecast = document.getElementById("forecast");
  forecast.innerHTML = "";
  d.time.forEach((date, i) => {
    const dayName = new Date(date).toLocaleDateString("ru-RU", { weekday: "short" });
    const [, dIcon] = weatherInfo(d.weather_code[i]);
    const el = document.createElement("div");
    el.className = "day";
    el.innerHTML = `
      <div class="d-name">${i === 0 ? "Сегодня" : dayName}</div>
      <div class="d-icon">${svg(dIcon)}</div>
      <div class="d-max">${Math.round(d.temperature_2m_max[i])}°</div>
      <div class="d-min">${Math.round(d.temperature_2m_min[i])}°</div>`;
    forecast.appendChild(el);
  });

  favCheckbox.checked = isFavorite(city);
  weatherEl.hidden = false;
}

async function showCity(city, withImage = true) {
  try {
    showStatus("Загрузка...");
    currentCity = city;
    const data = await getWeather(city.lat, city.lon);
    render(city, data);
    hideStatus();
    if (withImage) loadCityImage(city.name);
    else document.getElementById("city-img").hidden = true;
  } catch (err) {
    showStatus("Не удалось загрузить погоду. Проверьте интернет.", true);
  }
}

// ===== События =====
form.addEventListener("submit", async e => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  try {
    showStatus("Поиск города...");
    const city = await searchCity(q);
    await showCity(city);
  } catch (err) {
    weatherEl.hidden = true;
    showStatus(err.message || "Ошибка", true);
  }
});

geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) return showStatus("Геолокация не поддерживается", true);
  showStatus("Определяем местоположение...");
  navigator.geolocation.getCurrentPosition(
    pos => showCity({
      name: "Моё местоположение",
      country: "",
      lat: +pos.coords.latitude.toFixed(4),
      lon: +pos.coords.longitude.toFixed(4)
    }, false),
    () => showStatus("Доступ к геолокации запрещён", true)
  );
});

// ===== Старт =====
document.querySelectorAll("[data-icon]").forEach(el => { el.innerHTML = svg(el.dataset.icon); });
renderFavorites();
const favs = getFavorites();
showCity(favs.length ? favs[0] : { name: "Бишкек", country: "Кыргызстан", lat: 42.8746, lon: 74.5698 });
