const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const WIKI_URL = "https://ru.wikipedia.org/api/rest_v1/page/summary/";

const form = document.getElementById("search-form");
const input = document.getElementById("city-input");
const geoBtn = document.getElementById("geo-btn");
const statusEl = document.getElementById("status");
const weatherEl = document.getElementById("weather");
const favList = document.getElementById("favorites-list");
const favCheckbox = document.getElementById("fav-checkbox");

let currentCity = null;

function weatherInfo(code) {
  if (code === 0) return ["Ясно", "☀️"];
  if (code <= 2) return ["Малооблачно", "🌤️"];
  if (code === 3) return ["Пасмурно", "☁️"];
  if (code <= 48) return ["Туман", "🌫️"];
  if (code <= 57) return ["Морось", "🌦️"];
  if (code <= 67) return ["Дождь", "🌧️"];
  if (code <= 77) return ["Снег", "❄️"];
  if (code <= 82) return ["Ливень", "🌧️"];
  if (code <= 86) return ["Снегопад", "🌨️"];
  return ["Гроза", "⛈️"];
}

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

async function searchCity(query) {
  const data = await fetchJSON(
    `${GEO_URL}?name=${encodeURIComponent(query)}&count=1&language=ru`
  );
  if (!data.results || !data.results.length) throw new Error("Город не найден");
  const r = data.results[0];
  return { name: r.name, country: r.country || "", lat: r.latitude, lon: r.longitude };
}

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

function buildAdvice(current, daily) {
  const feels = current.apparent_temperature;
  const wind = current.wind_speed_10m;
  const code = current.weather_code;
  const rainChance = daily.precipitation_probability_max[0] || 0;
  const tips = [];

  if (feels <= -15) tips.push("🧥 Очень холодно: пуховик, шапка, шарф, перчатки и тёплая обувь.");
  else if (feels <= -5) tips.push("🧥 Холодно: зимняя куртка, шапка и перчатки.");
  else if (feels <= 5) tips.push("🧥 Прохладно: тёплая куртка и шарф.");
  else if (feels <= 15) tips.push("🧶 Свежо: лёгкая куртка или толстовка.");
  else if (feels <= 24) tips.push("👕 Комфортно: футболка и лёгкая кофта на вечер.");
  else if (feels <= 31) tips.push("🩳 Тепло: лёгкая одежда, шорты, головной убор.");
  else tips.push("🥵 Жарко: максимально лёгкая одежда, пейте больше воды.");

  const isRain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  const isSnow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  if (isRain || current.precipitation > 0) tips.push("☂️ Идёт дождь — обязательно возьмите зонт!");
  else if (rainChance >= 50) tips.push(`☂️ Вероятность осадков ${rainChance}% — лучше взять зонт.`);
  else if (isSnow) tips.push("🌨️ Идёт снег — наденьте непромокаемую обувь.");
  else tips.push("😎 Зонт не нужен.");

  if (wind >= 10) tips.push("💨 Сильный ветер — подойдёт ветровка.");
  if (code <= 1 && feels > 20) tips.push("🕶️ Солнечно — пригодятся очки и крем от солнца.");

  return tips;
}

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
  }
}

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
    chip.innerHTML = `<span>${city.name}</span><button title="Удалить">✕</button>`;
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

function render(city, data) {
  const c = data.current;
  const d = data.daily;
  const [text, icon] = weatherInfo(c.weather_code);

  document.getElementById("city-name").textContent = city.name;
  document.getElementById("city-country").textContent = city.country;
  document.getElementById("temp").textContent = Math.round(c.temperature_2m) + "°C";
  document.getElementById("desc").textContent = text;
  document.getElementById("icon").textContent = icon;
  document.getElementById("feels").textContent = Math.round(c.apparent_temperature) + "°C";
  document.getElementById("humidity").textContent = c.relative_humidity_2m + "%";
  document.getElementById("wind").textContent = c.wind_speed_10m + " м/с";
  document.getElementById("precip").textContent = c.precipitation + " мм";

  const adviceList = document.getElementById("advice-list");
  adviceList.innerHTML = "";
  buildAdvice(c, d).forEach(t => {
    const li = document.createElement("li");
    li.textContent = t;
    adviceList.appendChild(li);
  });

  const forecast = document.getElementById("forecast");
  forecast.innerHTML = "";
  d.time.forEach((date, i) => {
    const dayName = new Date(date).toLocaleDateString("ru-RU", { weekday: "short" });
    const [, dIcon] = weatherInfo(d.weather_code[i]);
    const el = document.createElement("div");
    el.className = "day";
    el.innerHTML = `
      <div class="d-name">${i === 0 ? "Сегодня" : dayName}</div>
      <div class="d-icon">${dIcon}</div>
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

renderFavorites();
const favs = getFavorites();
showCity(favs.length ? favs[0] : { name: "Бишкек", country: "Кыргызстан", lat: 42.8746, lon: 74.5698 });
