const form = document.querySelector("#repo-form");
const input = document.querySelector("#repo-input");
const message = document.querySelector("#form-message");
const card = document.querySelector("#repo-card");
const themeSelect = document.querySelector("#theme-select");
const widthRange = document.querySelector("#width-range");
const widthValue = document.querySelector("#width-value");
const privateToggle = document.querySelector("#private-toggle");
const copyButton = document.querySelector("#copy-button");
const snippetOutput = document.querySelector("#snippet-output");
const sparkPaths = document.querySelectorAll("#sparkline .spark, #sparkline .spark-shadow");
const appBaseUrl = "https://repo-readme-card.vercel.app";

const fields = {
  owner: document.querySelector("#repo-owner"),
  name: document.querySelector("#repo-name"),
  link: document.querySelector("#repo-link"),
  badge: document.querySelector("#repo-badge"),
  description: document.querySelector("#repo-description"),
  language: document.querySelector("#repo-language"),
  stars: document.querySelector("#repo-stars"),
  forks: document.querySelector("#repo-forks"),
  updated: document.querySelector("#repo-updated"),
  trendLabel: document.querySelector("#trend-label")
};

let currentRepo = {
  owner: "piedpiper",
  name: "middle-out-compression",
  private: true,
  description: "A revolutionary middle-out compression algorithm that changes everything.",
  language: "Go",
  stars: 42000,
  forks: 6900,
  updatedAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
  url: "https://github.com/piedpiper/middle-out-compression",
  trend: [2, 3, 3, 4, 4, 5, 5, 7, 9, 14, 18, 19, 23, 23, 26, 30, 28, 31, 35, 34, 38, 37, 41, 44, 42, 46, 45, 49],
  trendLabel: "Star trend"
};

function parseRepo(value) {
  const trimmed = value.trim();
  const githubMatch = trimmed.match(/github\.com[/:]([^/\s]+)\/([^/\s#?]+?)(?:\.git)?(?:[/?#].*)?$/i);
  const shorthandMatch = trimmed.match(/^([\w.-]+)\/([\w.-]+)$/);
  const match = githubMatch || shorthandMatch;

  if (!match) {
    throw new Error("Use a GitHub URL or owner/repo.");
  }

  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/i, "")
  };
}

function compactNumber(value) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}K`;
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

function buildTrendFromCommits(commits, fallback) {
  if (!Array.isArray(commits) || !commits.length) return fallback;

  const days = 28;
  const oneDay = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const counts = Array.from({ length: days }, () => 0);

  commits.forEach((item) => {
    const date = item.commit?.author?.date || item.commit?.committer?.date;
    if (!date) return;
    const ageInDays = Math.floor((now - new Date(date).getTime()) / oneDay);
    const bucket = days - 1 - ageInDays;
    if (bucket >= 0 && bucket < days) counts[bucket] += 1;
  });

  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total < 2) return fallback;

  let runningTotal = 0;
  return counts.map((count) => {
    runningTotal += count;
    return runningTotal;
  });
}

function buildTrendFromStargazers(stargazers, totalStars) {
  if (!Array.isArray(stargazers) || stargazers.length < 2) return null;

  const dates = stargazers
    .map((item) => item.starred_at)
    .filter(Boolean)
    .map((date) => new Date(date).getTime())
    .filter(Number.isFinite)
    .sort((a, b) => a - b);

  if (dates.length < 2) return null;

  const points = 28;
  const start = dates[0];
  const end = Math.max(Date.now(), dates[dates.length - 1]);
  const span = Math.max(1, end - start);
  const baseline = Math.max(0, totalStars - dates.length);
  const values = [];
  let cursor = 0;

  for (let index = 0; index < points; index += 1) {
    const threshold = start + (span * index) / (points - 1);
    while (cursor < dates.length && dates[cursor] <= threshold) {
      cursor += 1;
    }
    values.push(baseline + cursor);
  }

  return values;
}

function buildSparkPath(values) {
  const width = 320;
  const top = 7;
  const bottom = 92;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(1, max - min);
  const points = values.map((value, index) => {
    const x = 4 + (index / (values.length - 1)) * (width - 8);
    const y = bottom - ((value - min) / spread) * (bottom - top);
    return { x, y };
  });

  if (points.length < 2) return "";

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

function renderSparkline(values) {
  const path = buildSparkPath(values);
  sparkPaths.forEach((sparkPath) => {
    sparkPath.setAttribute("d", path);
  });
}

function updateSnippet() {
  const theme = themeSelect.value;
  const width = widthRange.value;
  const badge = privateToggle.checked ? fields.badge.textContent : "none";
  const params = new URLSearchParams({
    repo: `${currentRepo.owner}/${currentRepo.name}`,
    theme,
    width,
    badge
  });
  const imageUrl = `${appBaseUrl}/api/card?${params.toString()}`;
  snippetOutput.value = `[![${currentRepo.owner}/${currentRepo.name}](${imageUrl})](${currentRepo.url})`;
}

function renderRepo(repo) {
  currentRepo = repo;
  fields.owner.textContent = repo.owner;
  fields.name.textContent = repo.name;
  fields.link.href = repo.url;
  fields.link.setAttribute("aria-label", `Open ${repo.owner}/${repo.name} on GitHub`);
  fields.badge.textContent = repo.private ? "Private" : "Public";
  fields.description.textContent = repo.description || "No repository description yet.";
  fields.language.textContent = repo.language || "Code";
  fields.stars.textContent = compactNumber(repo.stars);
  fields.forks.textContent = compactNumber(repo.forks);
  fields.updated.textContent = relativeTime(repo.updatedAt);
  fields.trendLabel.textContent = repo.trendLabel || "Star trend";
  fields.badge.classList.toggle("hidden", !privateToggle.checked);
  renderSparkline(repo.trend || fallbackTrend(repo));
  updateSnippet();
}

async function fetchStarTrend(owner, repo, totalStars) {
  if (totalStars < 2) return null;

  try {
    const perPage = 100;
    const lastPage = Math.max(1, Math.ceil(totalStars / perPage));
    const pages = [...new Set([lastPage, Math.max(1, lastPage - 1)])];
    const headers = { Accept: "application/vnd.github.star+json" };
    const requests = pages.map((page) =>
      fetch(`https://api.github.com/repos/${owner}/${repo}/stargazers?per_page=${perPage}&page=${page}`, {
        headers
      })
    );

    const responses = await Promise.all(requests);
    const stargazers = [];

    for (const response of responses) {
      if (!response.ok) continue;
      const pageData = await response.json();
      if (Array.isArray(pageData)) stargazers.push(...pageData);
    }

    return buildTrendFromStargazers(stargazers, totalStars);
  } catch {
    return null;
  }
}

async function fetchCommitTrend(owner, repo, fallback) {
  try {
    const commitsResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=80`, {
      headers: { Accept: "application/vnd.github+json" }
    });

    if (!commitsResponse.ok) return fallback;

    const commits = await commitsResponse.json();
    return buildTrendFromCommits(commits, fallback);
  } catch {
    return fallback;
  }
}

async function fetchRepo(owner, repo) {
  const headers = { Accept: "application/vnd.github+json" };
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers
  });

  if (!response.ok) {
    if (response.status === 404) throw new Error("Repository not found or not public.");
    if (response.status === 403) throw new Error("GitHub rate limit reached. Try again later.");
    throw new Error("GitHub could not return that repository.");
  }

  const data = await response.json();
  const repoData = {
    owner: data.owner.login,
    name: data.name,
    private: data.private,
    description: data.description,
    language: data.language,
    stars: data.stargazers_count,
    forks: data.forks_count,
    updatedAt: data.pushed_at || data.updated_at,
    url: data.html_url
  };

  const fallback = fallbackTrend(repoData);
  const starTrend = await fetchStarTrend(owner, repo, repoData.stars);

  if (starTrend) {
    return { ...repoData, trend: starTrend, trendLabel: "Star trend" };
  }

  return {
    ...repoData,
    trend: await fetchCommitTrend(owner, repo, fallback),
    trendLabel: "Activity trend"
  };
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  const submitButton = form.querySelector("button");
  submitButton.disabled = true;
  submitButton.textContent = "Loading";

  try {
    const { owner, repo } = parseRepo(input.value);
    const repoData = await fetchRepo(owner, repo);
    renderRepo(repoData);
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Generate";
  }
});

themeSelect.addEventListener("change", () => {
  card.className = `repo-card theme-${themeSelect.value}`;
  updateSnippet();
});

widthRange.addEventListener("input", () => {
  card.style.setProperty("--card-width", `${widthRange.value}px`);
  widthValue.textContent = `${widthRange.value}px`;
  updateSnippet();
});

privateToggle.addEventListener("change", () => {
  fields.badge.classList.toggle("hidden", !privateToggle.checked);
  updateSnippet();
});

copyButton.addEventListener("click", async () => {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(snippetOutput.value);
  } else {
    snippetOutput.select();
    document.execCommand("copy");
  }
  copyButton.textContent = "Copied";
  setTimeout(() => {
    copyButton.textContent = "Copy";
  }, 1200);
});

renderRepo(currentRepo);
