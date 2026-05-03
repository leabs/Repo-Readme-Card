const themes = {
  dark: {
    surface: "#07100e",
    surface2: "#0d1714",
    text: "#e4eee8",
    muted: "#9eadad",
    accent: "#4abb72"
  },
  light: {
    surface: "#f8fbf8",
    surface2: "#e9f1ec",
    text: "#16201b",
    muted: "#66736d",
    accent: "#278a52"
  },
  forest: {
    surface: "#10211b",
    surface2: "#182d24",
    text: "#f0f6e8",
    muted: "#b4bead",
    accent: "#b6db6a"
  },
  ocean: {
    surface: "#07131a",
    surface2: "#102733",
    text: "#e6f5f7",
    muted: "#9bb5bd",
    accent: "#55c7d8"
  },
  sunset: {
    surface: "#201414",
    surface2: "#2f2027",
    text: "#fff3ed",
    muted: "#d8b4a7",
    accent: "#ff9b62"
  },
  ember: {
    surface: "#190f0c",
    surface2: "#2c1711",
    text: "#fff1e8",
    muted: "#d7aa94",
    accent: "#ff784d"
  },
  coral: {
    surface: "#211214",
    surface2: "#352023",
    text: "#fff1ef",
    muted: "#d9aaa7",
    accent: "#ff7f7a"
  },
  apricot: {
    surface: "#21170f",
    surface2: "#332717",
    text: "#fff5e8",
    muted: "#d8b996",
    accent: "#ffc06f"
  },
  "rose-gold": {
    surface: "#1f1418",
    surface2: "#332226",
    text: "#fff2f1",
    muted: "#d8aaa5",
    accent: "#f0a08d"
  },
  copper: {
    surface: "#1d120d",
    surface2: "#302017",
    text: "#fff0e4",
    muted: "#cfae98",
    accent: "#d98b56"
  },
  dusk: {
    surface: "#1c1420",
    surface2: "#302335",
    text: "#fff1f7",
    muted: "#c9a8b9",
    accent: "#ff8ebc"
  },
  ruby: {
    surface: "#160d13",
    surface2: "#26101b",
    text: "#fff0f5",
    muted: "#c9a7b6",
    accent: "#ff5f93"
  },
  mono: {
    surface: "#f6f6f3",
    surface2: "#e8e6df",
    text: "#171715",
    muted: "#67655e",
    accent: "#2f2f2b"
  },
  terminal: {
    surface: "#030504",
    surface2: "#0a0d0a",
    text: "#e8ffe8",
    muted: "#8ca18c",
    accent: "#7dff8a"
  }
};

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function compactNumber(value) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(value >= 10000000 ? 0 : 1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}K`;
  return String(value);
}

function relativeTime(isoDate) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["min", 60]
  ];
  const found = units.find(([, size]) => seconds >= size);
  if (!found) return "Updated just now";
  const [unit, size] = found;
  const amount = Math.floor(seconds / size);
  return `Updated ${amount} ${unit}${amount === 1 ? "" : "s"} ago`;
}

function hashString(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

function fallbackTrend(repo) {
  const seed = hashString(`${repo.owner}/${repo.name}`);
  const points = [];
  let value = Math.max(4, Math.log10(Math.max(repo.stars, 1)) * 5);

  for (let index = 0; index < 28; index += 1) {
    const wave = Math.sin((seed + index * 37) * 0.22) * 2.3;
    const lift = index > 16 ? 2.4 : 1.1;
    value += Math.max(0.2, lift + wave);
    points.push(Math.round(value));
  }

  return points;
}

function buildSparkPath(values) {
  const width = 300;
  const top = 48;
  const bottom = 118;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(1, max - min);
  const points = values.map((value, index) => {
    const x = 500 + (index / (values.length - 1)) * width;
    const y = bottom - ((value - min) / spread) * (bottom - top);
    return { x, y };
  });

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const previous = points[index - 1] || current;
    const afterNext = points[index + 2] || next;
    const cp1x = current.x + (next.x - previous.x) / 6;
    const cp1y = current.y + (next.y - previous.y) / 6;
    const cp2x = next.x - (afterNext.x - current.x) / 6;
    const cp2y = next.y - (afterNext.y - current.y) / 6;
    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
  }
  return path;
}

function truncate(value, maxLength) {
  const text = String(value || "");
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}...` : text;
}

async function fetchRepo(owner, name) {
  const response = await fetch(`https://api.github.com/repos/${owner}/${name}`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "repo-readme-card" }
  });

  if (!response.ok) {
    throw new Error("Repository not found");
  }

  const data = await response.json();
  return {
    owner: data.owner.login,
    name: data.name,
    private: data.private,
    description: data.description || "No repository description yet.",
    language: data.language || "Code",
    stars: data.stargazers_count || 0,
    forks: data.forks_count || 0,
    updatedAt: data.pushed_at || data.updated_at,
    url: data.html_url
  };
}

function renderSvg(repo, options) {
  const theme = themes[options.theme] || themes.dark;
  const width = Math.min(Math.max(Number(options.width) || 840, 560), 980);
  const height = 156;
  const path = buildSparkPath(fallbackTrend(repo));
  const badge = options.badge === "none" ? "" : `<text x="360" y="35" fill="${theme.muted}" font-size="13">${escapeXml(repo.private ? "Private" : "Public")}</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 840 156" role="img" aria-label="${escapeXml(`${repo.owner}/${repo.name}`)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.surface}"/>
      <stop offset="100%" stop-color="${theme.surface2}"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect x="0.5" y="0.5" width="839" height="155" rx="8" fill="url(#bg)" stroke="${theme.accent}" stroke-opacity="0.35"/>
  <a href="${escapeXml(repo.url)}" target="_blank">
    <text x="18" y="36" fill="${theme.accent}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="20" font-weight="700">${escapeXml(`${repo.owner} / ${repo.name}`)}</text>
  </a>
  ${badge}
  <text x="18" y="66" fill="${theme.muted}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="16">${escapeXml(truncate(repo.description, 56))}</text>
  <circle cx="25" cy="116" r="7" fill="${theme.accent}"/>
  <text x="39" y="122" fill="${theme.muted}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15">${escapeXml(repo.language)}</text>
  <text x="118" y="122" fill="${theme.muted}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15">Star ${compactNumber(repo.stars)}</text>
  <text x="205" y="122" fill="${theme.muted}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15">Fork ${compactNumber(repo.forks)}</text>
  <path d="${path}" fill="none" stroke="${theme.accent}" stroke-width="9" stroke-opacity="0.16" filter="url(#glow)"/>
  <path d="${path}" fill="none" stroke="${theme.accent}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="682" y="122" fill="${theme.muted}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15">${escapeXml(relativeTime(repo.updatedAt))}</text>
</svg>`;
}

module.exports = async function handler(request, response) {
  try {
    const { repo, theme, width, badge } = request.query;
    const match = String(repo || "").match(/^([^/]+)\/([^/]+)$/);
    if (!match) {
      response.status(400).send("Missing repo=owner/name");
      return;
    }

    const repoData = await fetchRepo(match[1], match[2]);
    const svg = renderSvg(repoData, { theme, width, badge });
    response.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    response.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    response.status(200).send(svg);
  } catch (error) {
    response.status(404).send(error.message);
  }
};
