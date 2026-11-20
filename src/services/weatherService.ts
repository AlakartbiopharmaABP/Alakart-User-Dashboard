export type WeatherIconName =
  | "sun"
  | "moon"
  | "partly-cloudy"
  | "cloud"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "thunderstorm";

export type WeatherLocation = {
  latitude: number;
  longitude: number;
  name: string;
  attribution?: string;
};

export type CurrentWeather = {
  temperatureC: number;
  weatherCode: number;
  condition: string;
  icon: WeatherIconName;
  isDay: boolean;
  precipitationMm: number;
  location: WeatherLocation;
};

export type AyurvedicRemedy = {
  dosha: "Pitta" | "Vata" | "Kapha";
  text: string;
  herb: string;
};

type CurrentWeatherResponse = {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
    is_day?: number;
    precipitation?: number;
  };
};

type GeocodingResponse = {
  results?: Array<{
    name: string;
    latitude: number;
    longitude: number;
    admin1?: string;
    country?: string;
    country_code?: string;
  }>;
};

type ReverseGeocodingResponse = {
  name?: string;
  display_name?: string;
  address?: {
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    hamlet?: string;
    residential?: string;
    city_district?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state_district?: string;
    state?: string;
  };
};

let lastNominatimRequestAt = 0;
let nominatimRequestQueue: Promise<void> = Promise.resolve();

const CONDITION_BY_CODE: Record<number, { label: string; icon: WeatherIconName }> = {
  0: { label: "Clear", icon: "sun" },
  1: { label: "Mainly clear", icon: "partly-cloudy" },
  2: { label: "Partly cloudy", icon: "partly-cloudy" },
  3: { label: "Overcast", icon: "cloud" },
  45: { label: "Fog", icon: "fog" },
  48: { label: "Rime fog", icon: "fog" },
  51: { label: "Light drizzle", icon: "drizzle" },
  53: { label: "Drizzle", icon: "drizzle" },
  55: { label: "Dense drizzle", icon: "drizzle" },
  56: { label: "Freezing drizzle", icon: "drizzle" },
  57: { label: "Freezing drizzle", icon: "drizzle" },
  61: { label: "Light rain", icon: "rain" },
  63: { label: "Rain", icon: "rain" },
  65: { label: "Heavy rain", icon: "rain" },
  66: { label: "Freezing rain", icon: "rain" },
  67: { label: "Heavy freezing rain", icon: "rain" },
  71: { label: "Light snow", icon: "snow" },
  73: { label: "Snow", icon: "snow" },
  75: { label: "Heavy snow", icon: "snow" },
  77: { label: "Snow grains", icon: "snow" },
  80: { label: "Rain showers", icon: "rain" },
  81: { label: "Rain showers", icon: "rain" },
  82: { label: "Heavy rain showers", icon: "rain" },
  85: { label: "Snow showers", icon: "snow" },
  86: { label: "Heavy snow showers", icon: "snow" },
  95: { label: "Thunderstorm", icon: "thunderstorm" },
  96: { label: "Thunderstorm with hail", icon: "thunderstorm" },
  99: { label: "Thunderstorm with hail", icon: "thunderstorm" },
};

const WEATHER_REMEDIES = {
  hot: {
    dosha: "Pitta",
    text: "On warm days, favor lighter meals and sip water regularly.",
    herb: "Coriander, as a culinary herb",
  },
  cool: {
    dosha: "Vata",
    text: "In cool weather, choose warm meals and dress in comfortable layers.",
    herb: "Ginger, as a food seasoning",
  },
  wet: {
    dosha: "Kapha",
    text: "In wet weather, stay comfortably dry and choose balanced meals.",
    herb: "Tulsi, as a culinary infusion",
  },
  mild: {
    dosha: "Vata",
    text: "For mild conditions, keep a comfortable routine and drink to thirst.",
    herb: "Mint, as a culinary herb",
  },
} satisfies Record<string, AyurvedicRemedy>;

export function getCurrentCoordinates(
  signal?: AbortSignal,
): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Location request was cancelled.", "AbortError"));
      return;
    }

    if (!navigator.geolocation) {
      reject(new Error("Location access is not supported by this browser."));
      return;
    }

    const onAbort = () => reject(new DOMException("Location request was cancelled.", "AbortError"));
    signal?.addEventListener("abort", onAbort, { once: true });
    const finish = () => signal?.removeEventListener("abort", onAbort);

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        finish();
        if (signal?.aborted) {
          reject(new DOMException("Location request was cancelled.", "AbortError"));
          return;
        }
        resolve({ latitude: coords.latitude, longitude: coords.longitude });
      },
      (error) => {
        finish();
        if (signal?.aborted) {
          reject(new DOMException("Location request was cancelled.", "AbortError"));
          return;
        }
        const message = error.code === error.PERMISSION_DENIED
          ? "Location permission was denied."
          : error.code === error.POSITION_UNAVAILABLE
            ? "Your current location is unavailable."
            : "Location lookup timed out.";
        reject(new Error(message));
      },
      { enableHighAccuracy: false, maximumAge: 0, timeout: 10_000 },
    );
  });
}

function waitForNominatimSlot(signal?: AbortSignal): Promise<void> {
  const scheduledRequest = nominatimRequestQueue.then(async () => {
    const delay = Math.max(0, 1100 - (Date.now() - lastNominatimRequestAt));

    if (delay > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          signal?.removeEventListener("abort", onAbort);
          resolve();
        }, delay);
        const onAbort = () => {
          window.clearTimeout(timer);
          reject(new DOMException("Reverse geocoding was cancelled.", "AbortError"));
        };
        signal?.addEventListener("abort", onAbort, { once: true });
      });
    }

    if (signal?.aborted) {
      throw new DOMException("Reverse geocoding was cancelled.", "AbortError");
    }

    lastNominatimRequestAt = Date.now();
  });

  nominatimRequestQueue = scheduledRequest.catch(() => undefined);
  return scheduledRequest;
}

export async function getLocationName(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<{ name: string; attribution: string }> {
  await waitForNominatimSlot(signal);
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(latitude),
    lon: String(longitude),
    zoom: "18",
    addressdetails: "1",
    "accept-language": "en",
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    throw new Error("Unable to find a readable name for this location.");
  }

  const result = await response.json() as ReverseGeocodingResponse;
  const address = result.address;
  const area = address?.neighbourhood || address?.suburb || address?.quarter || address?.hamlet || address?.residential;
  const city = address?.city || address?.town || address?.village || address?.municipality || address?.city_district || address?.county;
  const state = address?.state || address?.state_district;
  const locality = [area, city, state]
    .filter((part, index, parts): part is string => Boolean(part) && parts.indexOf(part) === index)
    .join(", ");

  return {
    name: locality || result.name || result.display_name || "Location name unavailable",
    attribution: "OpenStreetMap contributors",
  };
}

export async function findCityLocation(query: string, signal?: AbortSignal): Promise<WeatherLocation> {
  const params = new URLSearchParams({
    name: query.trim(),
    count: "10",
    language: "en",
    format: "json",
  });
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal });

  if (!response.ok) {
    throw new Error("City search is temporarily unavailable. Please try again.");
  }

  const result = await response.json() as GeocodingResponse;
  const matches = result.results ?? [];
  const match = matches.find((item) => item.country_code === "IN") ?? matches[0];

  if (!match) {
    throw new Error("No matching city was found. Check the spelling and try again.");
  }

  return {
    latitude: match.latitude,
    longitude: match.longitude,
    name: [match.name, match.admin1].filter(Boolean).join(", "),
  };
}

export async function getCurrentWeather(
  location: WeatherLocation,
  signal?: AbortSignal,
): Promise<CurrentWeather> {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: "temperature_2m,weather_code,is_day,precipitation",
    timezone: "auto",
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });

  if (!response.ok) {
    throw new Error("Weather data is temporarily unavailable. Please retry.");
  }

  const result = await response.json() as CurrentWeatherResponse;
  const current = result.current;

  if (
    !current ||
    typeof current.temperature_2m !== "number" ||
    typeof current.weather_code !== "number"
  ) {
    throw new Error("The weather service returned incomplete current conditions.");
  }

  const condition = CONDITION_BY_CODE[current.weather_code] ?? {
    label: "Conditions unavailable",
    icon: "cloud" as const,
  };
  const isDay = current.is_day === 1;

  return {
    temperatureC: current.temperature_2m,
    weatherCode: current.weather_code,
    condition: condition.label,
    isDay,
    precipitationMm: current.precipitation ?? 0,
    icon: !isDay && condition.icon === "sun" ? "moon" : condition.icon,
    location,
  };
}

export function getAyurvedicRemedy(weather: CurrentWeather): AyurvedicRemedy {
  const isWet = weather.precipitationMm > 0 ||
    (weather.weatherCode >= 51 && weather.weatherCode <= 67) ||
    (weather.weatherCode >= 80 && weather.weatherCode <= 82);

  if (isWet) return WEATHER_REMEDIES.wet;
  if (weather.temperatureC >= 30) return WEATHER_REMEDIES.hot;
  if (weather.temperatureC <= 18) return WEATHER_REMEDIES.cool;
  return WEATHER_REMEDIES.mild;
}
