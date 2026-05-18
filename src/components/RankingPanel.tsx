import { useEffect, useState } from "react";
import {
  fetchRankingBoard,
  type GameType,
  type RankingEntry,
  type RankingSummary,
} from "../lib/rankings";
import { supabase } from "../lib/supabaseClient";

type RankingPanelProps = {
  gameType: GameType;
  currentScore?: number;
  variant?: "excel" | "jira" | "calendar";
  onClose?: () => void;
};

const titleByGame: Record<GameType, string> = {
  excel: "Excel 랭킹",
  jira: "Jira 랭킹",
  calendar: "Calendar 랭킹",
};

function anonymousEmployeeNumber(userId: string): string {
  let hash = 0;

  for (let index = 0; index < userId.length; index += 1) {
    hash = (hash * 31 + userId.charCodeAt(index)) % 1000;
  }

  return String(hash).padStart(3, "0");
}

function normalizeUserId(userId: string): string {
  return String(userId).trim().toLowerCase();
}

function userLabel(entry: RankingEntry, currentUserId: string | null): string {
  if (currentUserId && normalizeUserId(entry.user_id) === normalizeUserId(currentUserId)) {
    return "나";
  }

  return `익명 사원 ${anonymousEmployeeNumber(entry.user_id)}`;
}

export function RankingPanel({
  gameType,
  currentScore,
  variant = gameType,
  onClose,
}: RankingPanelProps) {
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [summary, setSummary] = useState<RankingSummary | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    async function load() {
      setLoading(true);
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id ?? null;
      let board = await fetchRankingBoard(gameType, currentScore, userId ?? undefined);

      if (board.entries.length === 0 && board.summary.total > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        board = await fetchRankingBoard(gameType, currentScore, userId ?? undefined);
      }

      if (!alive) return;
      setCurrentUserId(userId);
      setEntries(board.entries);
      setSummary(board.summary);
      setLoadError(board.summary.error ?? null);
      setLoading(false);
    }

    void load();

    return () => {
      alive = false;
    };
  }, [gameType, currentScore]);

  const accent = variant === "excel" ? "#107c41" : variant === "jira" ? "#0c66e4" : "#4285f4";
  const border = variant === "excel" ? "#107c41" : variant === "jira" ? "#dfe1e6" : "#dadce0";

  const rankForScore = (score: number) =>
    entries.filter((entry) => entry.score > score).length + 1;

  return (
    <div
      style={{
        border: `1.5px solid ${border}`,
        borderRadius: variant === "calendar" ? 14 : 6,
        background: "#fff",
        color: "#202124",
        overflow: "hidden",
        boxShadow: "0 12px 32px rgba(0,0,0,.12)",
        fontFamily:
          variant === "calendar"
            ? "'Google Sans', Roboto, sans-serif"
            : "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "12px 14px",
          borderBottom: "1px solid #eef0f3",
          background: variant === "excel" ? "#f3fbf6" : "#fff",
        }}
      >
        <strong style={{ color: accent, fontSize: 15 }}>{titleByGame[gameType]}</strong>
        <span style={{ marginLeft: "auto", color: "#6b7280", fontSize: 12 }}>Top 10</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="랭킹 닫기"
            style={{
              border: 0,
              background: "transparent",
              cursor: "pointer",
              color: "#202124",
              fontSize: 18,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        )}
      </div>

      {summary && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 8,
            padding: "12px 14px",
            borderBottom: "1px solid #eef0f3",
          }}
        >
          {[
            ["최고 점수", summary.myBest === null ? "-" : summary.myBest.toLocaleString()],
            ["현재 순위", summary.rank === null ? "-" : `${summary.rank}위`],
            ["기록 수", summary.total.toLocaleString()],
          ].map(([label, value]) => (
            <div key={label} style={{ background: "#f8f9fa", borderRadius: 5, padding: "8px 6px" }}>
              <div style={{ color: "#6b7280", fontSize: 11, marginBottom: 3 }}>{label}</div>
              <div style={{ color: "#202124", fontSize: 14, fontWeight: 800 }}>{value}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ padding: "8px 0" }}>
        {loading ? (
          <div style={{ padding: "18px 14px", color: "#6b7280", fontSize: 13 }}>불러오는 중...</div>
        ) : loadError ? (
          <div style={{ padding: "18px 14px", color: "#c42b1c", fontSize: 13, lineHeight: 1.6 }}>
            {loadError}
          </div>
        ) : entries.length === 0 ? (
          <div style={{ padding: "18px 14px", color: "#6b7280", fontSize: 13 }}>
            아직 랭킹 기록이 없습니다.
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              style={{
                display: "grid",
                gridTemplateColumns: "34px 1fr auto",
                alignItems: "center",
                gap: 10,
                padding: "8px 14px",
                background:
                  currentUserId && normalizeUserId(entry.user_id) === normalizeUserId(currentUserId)
                    ? "rgba(66,133,244,.08)"
                    : "#fff",
                fontSize: 13,
              }}
            >
              <strong style={{ color: rankForScore(entry.score) <= 3 ? accent : "#6b7280" }}>
                {rankForScore(entry.score)}
              </strong>
              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                {userLabel(entry, currentUserId)}
              </span>
              <strong>{entry.score.toLocaleString()}</strong>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
