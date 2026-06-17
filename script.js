const storageKey = "travel-map.places";
const statusEl = document.querySelector("#status");
const placesList = document.querySelector("#places-list");
const form = document.querySelector("#city-form");
const input = document.querySelector("#city-input");
const submitButton = document.querySelector("#add-city");
const clearButton = document.querySelector("#clear-map");

const map = L.map("map").setView([30, 0], 2);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const markers = new Map();
let places = loadPlaces();

function setStatus(message) {
  statusEl.textContent = message;
}

function loadPlaces() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || [];
  } catch {
    return [];
  }
}

function savePlaces() {
  localStorage.setItem(storageKey, JSON.stringify(places));
}

function markerPopup(place) {
  return `<strong>${escapeHtml(place.name)}</strong><br><span>${place.lat.toFixed(4)}, ${place.lon.toFixed(4)}</span>`;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

function addMarker(place) {
  const marker = L.marker([place.lat, place.lon]).addTo(map);
  marker.bindPopup(markerPopup(place));
  markers.set(place.id, marker);
}

function removePlace(id) {
  const marker = markers.get(id);
  if (marker) {
    map.removeLayer(marker);
    markers.delete(id);
  }
  places = places.filter((place) => place.id !== id);
  savePlaces();
  renderPlaces();
}

function renderPlaces() {
  placesList.innerHTML = "";

  if (places.length === 0) {
    placesList.innerHTML = "<li class=\"place-coords\">No places saved yet.</li>";
    return;
  }

  const bounds = [];
  for (const place of places) {
    if (!markers.has(place.id)) {
      addMarker(place);
    }

    bounds.push([place.lat, place.lon]);
    const item = document.createElement("li");
    item.className = "place-item";
    item.innerHTML = `
      <div>
        <div class="place-name">${escapeHtml(place.name)}</div>
        <div class="place-coords">${place.lat.toFixed(4)}, ${place.lon.toFixed(4)}</div>
      </div>
      <button class="remove-button" type="button" aria-label="Remove ${escapeHtml(place.name)}">x</button>
    `;
    item.querySelector("button").addEventListener("click", () => removePlace(place.id));
    item.addEventListener("click", () => markers.get(place.id)?.openPopup());
    placesList.appendChild(item);
  }

  if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [28, 28] });
  } else if (bounds.length === 1) {
    map.setView(bounds[0], 8);
  }
}

async function geocodeCity(cityName) {
  const params = new URLSearchParams({
    format: "json",
    limit: "1",
    q: cityName,
    "accept-language": navigator.language || "en",
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`);
  if (!response.ok) {
    throw new Error("The geocoding service is unavailable.");
  }

  const results = await response.json();
  if (!results.length) {
    throw new Error("City not found.");
  }

  return results[0];
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const cityName = input.value.trim();
  if (!cityName) {
    setStatus("Type a city name first.");
    return;
  }

  submitButton.disabled = true;
  setStatus(`Searching for ${cityName}...`);

  try {
    const result = await geocodeCity(cityName);
    const place = {
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      name: result.display_name.split(",")[0],
      lat: Number(result.lat),
      lon: Number(result.lon),
    };

    places = [place, ...places];
    savePlaces();
    addMarker(place);
    renderPlaces();
    markers.get(place.id).openPopup();
    input.value = "";
    setStatus(`${place.name} was added to your map.`);
  } catch (error) {
    setStatus(error.message);
  } finally {
    submitButton.disabled = false;
  }
});

clearButton.addEventListener("click", () => {
  for (const marker of markers.values()) {
    map.removeLayer(marker);
  }
  markers.clear();
  places = [];
  savePlaces();
  renderPlaces();
  setStatus("Map cleared.");
});

renderPlaces();
