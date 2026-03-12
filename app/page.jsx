"use client";

import { useMemo, useState } from "react";

const SENTIMENT_CONFIG = {
  bullish: { label: "BULLISH", color: "#22c55e", icon: "▲" },
  bearish: { label: "BEARISH", color: "#ef4444", icon: "▼" },
  neutral: { label: "NEUTRAL", color: "#f59e0b", icon: "◆" },
};

function TakeCard({ take }) {
  const s = SENTIMENT_CONFIG[take.sentiment] || SENTIMENT_CONFIG.neutral;

  return (
    <div
      style={{
        border: "1px solid rgba(255,255,255,0.1)",
        borderLeft: `4px solid ${s.color}`,
        borderRadius: 8,
        padding: 16,
        marginBottom: 14,
        background: "#0f172a",
        color: "white",
      }}
    >
      <div style={{ marginBottom: 8 }}>
        <strong style={{ color: s.color }}>
          {s.icon} {s.label}
        </strong>{" "}
        • {take.source} {take.author ? `• ${take.author}` : ""}
      </div>

      <div style={{ fontWeight: "bold", marginBottom: 6 }}>
        {take.title}
      </div>

      <div style={{ color: "#cbd5f5", marginBottom: 8 }}>
        {take.excerpt}
      </div>

      <a href={take.url} target="_blank" rel="noreferrer">
        Read article
      </a>
    </div>
  );
}

function FilterButton({ label, value, activeFilter, setFilter, color }) {
  const isActive = activeFilter === value;

  return (
    <button
      onClick={() => setFilter(value)}
     style={{
        padding: "8px 12px",
        borderRadius: 999,
        border: `1px solid ${isActive ? color : "#d1d5db"}`,
        background: isActive ? color : "#f3f4f6",
        color: isActive ? "white" : "#111827",
        cursor: "pointer",
        fontWeight: 600,
    }}
    >
      {label}
    </button>
  );
}

export default function Page() {
  const [player, setPlayer] = useState("");
  const [results, setResults] = useState([]);
  const [filter, setFilter] = useState("all");

  async function search() {
    try {
      const res = await fetch(`/api/search?player=${encodeURIComponent(player)}`);
      const text = await res.text();

      console.log("API raw response:", text);

      const data = text ? JSON.parse(text) : {};

      if (!res.ok) {
        alert(data.error || "Search failed");
        return;
      }

      setResults(data.results || []);
      setFilter("all");
    } catch (err) {
      console.error(err);
      alert("Search failed. Check Terminal for the backend error.");
    }
  }

  const filteredResults = useMemo(() => {
    if (filter === "all") return results;
    return results.filter((r) => r.sentiment === filter);
  }, [results, filter]);

  return (
    <main
      style={{
        maxWidth: 900,
        margin: "40px auto",
        fontFamily: "sans-serif",
        padding: "0 16px",
        color: "white",
      }}
    >
      <h1>Fantasy Baseball Scout</h1>

      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <input
          value={player}
          onChange={(e) => setPlayer(e.target.value)}
          placeholder="Enter player name"
          style={{
            padding: 10,
            flex: 1,
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.15)",
            background: "#111827",
            color: "white",
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") search();
          }}
        />

        <button
          onClick={search}
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            border: "none",
            background: "#2563eb",
            color: "white",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          Search
        </button>
      </div>

      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          marginBottom: 20,
        }}
      >
        <FilterButton
          label={`All (${results.length})`}
          value="all"
          activeFilter={filter}
          setFilter={setFilter}
          color="#475569"
        />
        <FilterButton
          label={`Bullish (${results.filter((r) => r.sentiment === "bullish").length})`}
          value="bullish"
          activeFilter={filter}
          setFilter={setFilter}
          color="#16a34a"
        />
        <FilterButton
          label={`Bearish (${results.filter((r) => r.sentiment === "bearish").length})`}
          value="bearish"
          activeFilter={filter}
          setFilter={setFilter}
          color="#dc2626"
        />
        <FilterButton
          label={`Neutral (${results.filter((r) => r.sentiment === "neutral").length})`}
          value="neutral"
          activeFilter={filter}
          setFilter={setFilter}
          color="#d97706"
        />
      </div>

      {results.length > 0 && (
        <div style={{ marginBottom: 18, color: "#94a3b8" }}>
          Showing {filteredResults.length} of {results.length} results
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        {filteredResults.map((r) => (
          <TakeCard key={r.url} take={r} />
        ))}
      </div>
    </main>
  );
}