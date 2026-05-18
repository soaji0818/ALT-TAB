import { supabase } from "./supabaseClient";

export type GameType = "excel" | "jira" | "calendar";

export type RankingEntry = {
  id: string;
  user_id: string;
  game_type: GameType;
  score: number;
  accuracy: number | null;
  duration_sec: number | null;
  completed_count: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type RankingPayload = {
  gameType: GameType;
  score: number;
  accuracy?: number | null;
  durationSec?: number | null;
  completedCount?: number | null;
  metadata?: Record<string, unknown>;
};

export type RankingSummary = {
  myBest: number | null;
  rank: number | null;
  total: number;
  error?: string;
};

export type RankingBoard = {
  entries: RankingEntry[];
  summary: RankingSummary;
};

const SELECT_COLUMNS =
  "id,user_id,game_type,score,accuracy,duration_sec,completed_count,metadata,created_at,updated_at";

function rankForScore(entries: RankingEntry[], score: number): number {
  return entries.filter((entry) => entry.score > score).length + 1;
}

export async function submitRanking(
  payload: RankingPayload,
): Promise<RankingSummary | null> {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  const user = sessionData.session?.user ?? null;

  if (sessionError || !user) {
    return {
      myBest: null,
      rank: null,
      total: 0,
      error: "로그인 세션을 확인할 수 없습니다.",
    };
  }

  const nextScore = Math.max(0, Math.round(payload.score));

  const { error } = await supabase.rpc("submit_ranking_score", {
    p_game_type: payload.gameType,
    p_score: nextScore,
    p_accuracy: payload.accuracy ?? null,
    p_duration_sec: payload.durationSec ?? null,
    p_completed_count: payload.completedCount ?? null,
    p_metadata: payload.metadata ?? {},
  });

  if (error) {
    return {
      myBest: null,
      rank: null,
      total: 0,
      error: `랭킹 저장 실패: ${error.message}`,
    };
  }

  return fetchRankingSummary(payload.gameType, nextScore, user.id);
}

export async function fetchRankingBoard(
  gameType: GameType,
  currentScore?: number,
  userId?: string,
  limit = 10,
): Promise<RankingBoard> {
  const sessionUserId =
    (await supabase.auth.getSession()).data.session?.user?.id ?? null;

  const authUserId = sessionUserId
    ? null
    : (await supabase.auth.getUser()).data.user?.id ?? null;

  const currentUserId = userId ?? sessionUserId ?? authUserId;

  const { data, error } = await supabase
    .from("ranking_scores")
    .select(SELECT_COLUMNS)
    .eq("game_type", gameType)
    .order("score", { ascending: false })
    .order("updated_at", { ascending: true })
    .limit(1000);

  if (error) {
    return {
      entries: [],
      summary: {
        myBest: null,
        rank: null,
        total: 0,
        error: `랭킹 조회 실패: ${error.message}`,
      },
    };
  }

  const entries = (data ?? []) as RankingEntry[];
  const myEntry = currentUserId
    ? entries.find((entry) => entry.user_id === currentUserId)
    : undefined;

  const myBest = myEntry?.score ?? null;
  const rankScore = typeof currentScore === "number" ? currentScore : myBest;
  const rank = typeof rankScore === "number" ? rankForScore(entries, rankScore) : null;

  return {
    entries: entries.slice(0, limit),
    summary: {
      myBest,
      rank,
      total: entries.length,
    },
  };
}

export async function fetchRankingSummary(
  gameType: GameType,
  score?: number,
  userId?: string,
): Promise<RankingSummary> {
  const board = await fetchRankingBoard(gameType, score, userId, 1000);
  return board.summary;
}
