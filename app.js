const PLAYER_COUNT = 9;
const STREAM_SOURCE = "stream.json";

function extractVideoId(value) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtube.com")) {
      if (url.pathname.startsWith("/watch")) {
        return url.searchParams.get("v");
      }
      if (url.pathname.startsWith("/live/")) {
        return url.pathname.split("/").pop() || null;
      }
      const embedMatch = url.pathname.match(/\/embed\/([^/?]+)/);
      if (embedMatch) {
        return embedMatch[1];
      }
      const shortsMatch = url.pathname.match(/\/shorts\/([^/?]+)/);
      if (shortsMatch) {
        return shortsMatch[1];
      }
    }

    if (url.hostname === "youtu.be") {
      return url.pathname.replace("/", "") || null;
    }
  } catch (_error) {
    const fallbackMatch = trimmed.match(/(?:v=|\/)([0-9A-Za-z_-]{11})(?:&|$)/);
    if (fallbackMatch) {
      return fallbackMatch[1];
    }
  }

  if (/^[0-9A-Za-z_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

function buildEmbedUrl(videoId) {
  if (!videoId) {
    return "about:blank";
  }

  const params = new URLSearchParams({
    autoplay: "1",
    mute: "1",
    playsinline: "1",
    rel: "0",
  });

  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

function createIframe(videoId, index) {
  const iframe = document.createElement("iframe");
  iframe.title = `YouTube player ${index + 1}`;
  iframe.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.allowFullscreen = true;
  iframe.src = buildEmbedUrl(videoId);
  return iframe;
}

function normalizeStreamList(raw) {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (raw && Array.isArray(raw.streams)) {
    return raw.streams;
  }
  return [];
}

function sanitizeJson(text) {
  const withoutBlockComments = text.replace(/\/\*[\s\S]*?\*\//g, "");

  const withoutLineComments = withoutBlockComments.replace(
    /(^|[^:\\])\/\/.*$/gm,
    (fullMatch, prefix) => prefix
  );

  return withoutLineComments.replace(/,\s*([}\]])/g, "$1");
}

async function loadStreams() {
  const response = await fetch(STREAM_SOURCE, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`stream.json okunamadı: ${response.status}`);
  }
  const rawText = await response.text();
  let data;
  try {
    data = JSON.parse(sanitizeJson(rawText));
  } catch (error) {
    throw new Error(`stream.json parse edilemedi: ${error.message}`);
  }
  const list = normalizeStreamList(data);
  return list.slice(0, PLAYER_COUNT).map((entry) => {
    if (typeof entry === "string") {
      return extractVideoId(entry);
    }
    if (entry && typeof entry.url === "string") {
      return extractVideoId(entry.url);
    }
    if (entry && typeof entry.id === "string") {
      return extractVideoId(entry.id);
    }
    return null;
  });
}

async function init() {
  try {
    const videos = await loadStreams();
    const slots = new Array(PLAYER_COUNT).fill(null);

    videos.forEach((videoId, index) => {
      slots[index] = videoId ?? null;
    });

    slots.forEach((videoId, index) => {
      const iframe = createIframe(videoId, index);
      document.body.appendChild(iframe);
    });

    const remaining = PLAYER_COUNT - slots.length;
    for (let i = 0; i < remaining; i += 1) {
      const iframe = createIframe(null, videos.length + i);
      document.body.appendChild(iframe);
    }
  } catch (error) {
    console.error("Akışlar yüklenirken hata oluştu:", error);
    for (let i = 0; i < PLAYER_COUNT; i += 1) {
      const iframe = createIframe(null, i);
      document.body.appendChild(iframe);
    }
  }
}

window.addEventListener("DOMContentLoaded", init);

