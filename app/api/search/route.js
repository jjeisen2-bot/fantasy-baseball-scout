export const runtime = "nodejs";

const TRUSTED_SITES = [
  "fangraphs.com",
  "fantasypros.com",
  "pitcherlist.com",
  "rotowire.com",
  "rotoballer.com",
  "cbssports.com",
  "espn.com",
  "sports.yahoo.com",
  "baseballprospectus.com",
  "theathletic.com",
];

const BULLISH = [
  "breakout",
  "sleeper",
  "target",
  "upside",
  "value",
  "buy",
  "must draft",
  "love",
  "profit",
  "undervalued",
  "top 20",
  "top 25",
  "league winner",
];

const BEARISH = [
  "bust",
  "avoid",
  "fade",
  "risk",
  "downside",
  "concern",
  "overvalued",
  "sell",
  "regression",
  "not a top",
  "outside top",
];

function classify(text = "") {
  const t = text.toLowerCase();

  for (const word of BEARISH) {
    if (t.includes(word)) return "bearish";
  }

  for (const word of BULLISH) {
    if (t.includes(word)) return "bullish";
  }

  return "neutral";
}

function getSource(url = "") {
  try {
    const host = new URL(url).hostname.replace("www.", "");

    if (host.includes("fangraphs")) return "FanGraphs";
    if (host.includes("fantasypros")) return "FantasyPros";
    if (host.includes("pitcherlist")) return "Pitcher List";
    if (host.includes("rotowire")) return "RotoWire";
    if (host.includes("rotoballer")) return "RotoBaller";
    if (host.includes("cbssports")) return "CBS Sports";
    if (host.includes("espn")) return "ESPN";
    if (host.includes("yahoo")) return "Yahoo Sports";
    if (host.includes("baseballprospectus")) return "Baseball Prospectus";
    if (host.includes("theathletic")) return "The Athletic";

    return host;
  } catch {
    return "Unknown";
  }
}

function isTrusted(url = "") {
  try {
    const host = new URL(url).hostname.replace("www.", "");
    return TRUSTED_SITES.some(
      (site) => host === site || host.endsWith(`.${site}`)
    );
  } catch {
    return false;
  }
}

function decodeHtmlEntities(text = "") {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#8217;/g, "’")
    .replace(/&#8216;/g, "‘")
    .replace(/&#8220;/g, "“")
    .replace(/&#8221;/g, "”");
}

function stripTags(text = "") {
  return decodeHtmlEntities(text)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeWhitespace(text = "") {
  return text.replace(/\s+/g, " ").trim();
}

function looksUsefulParagraph(text = "") {
  if (!text) return false;
  if (text.length < 80) return false;
  if (text.length > 800) return false;

  const badStarts = [
    "subscribe",
    "sign up",
    "advertisement",
    "read more",
    "share this",
    "all rights reserved",
    "cookies",
    "privacy policy",
  ];

  const lower = text.toLowerCase();
  if (badStarts.some((b) => lower.includes(b))) return false;

  return true;
}

async function getArticlePreview(url, player) {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (!res.ok) return null;

    const html = await res.text();
    if (!html) return null;

    const paragraphMatches = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => stripTags(m[1]))
      .map((p) => normalizeWhitespace(p))
      .filter(looksUsefulParagraph);

    if (!paragraphMatches.length) return null;

    const playerParts = player
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const matchingParagraphs = paragraphMatches.filter((p) => {
      const lower = p.toLowerCase();
      return playerParts.some((part) => lower.includes(part));
    });

    const chosen = matchingParagraphs.length
      ? matchingParagraphs.slice(0, 3)
      : paragraphMatches.slice(0, 3);

    return chosen.join(" ");
  } catch {
    return null;
  }
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const player = (searchParams.get("player") || "").trim();

    if (!player) {
      return Response.json({ error: "Missing player name" }, { status: 400 });
    }

    const key = process.env.SERPAPI_KEY;

    if (!key) {
      return Response.json(
        { error: "Missing SERPAPI_KEY in .env.local" },
        { status: 500 }
      );
    }

    const siteQuery = TRUSTED_SITES.map((site) => `site:${site}`).join(" OR ");

    const query = `"${player}" fantasy baseball sleeper OR breakout OR bust OR rankings OR projections OR outlook (${siteQuery})`;

    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google");
    url.searchParams.set("q", query);
    url.searchParams.set("api_key", key);
    url.searchParams.set("num", "10");

    const res = await fetch(url.toString(), { cache: "no-store" });
    const data = await res.json();

    if (!res.ok) {
      return Response.json(
        { error: data.error || "SerpAPI request failed" },
        { status: 500 }
      );
    }

    const rawResults = (data.organic_results || []).filter(
      (item) => item.link && isTrusted(item.link)
    );

    const results = await Promise.all(
      rawResults.map(async (item) => {
        const combinedText = `${item.title || ""} ${item.snippet || ""}`;
        const preview = await getArticlePreview(item.link, player);

        return {
          title: item.title || "Untitled",
          excerpt: preview || item.snippet || "",
          url: item.link,
          source: getSource(item.link),
          author: null,
          sentiment: classify(combinedText),
        };
      })
    );

    return Response.json({ results });
  } catch (error) {
    return Response.json(
      { error: error.message || "Unknown server error" },
      { status: 500 }
    );
  }
}