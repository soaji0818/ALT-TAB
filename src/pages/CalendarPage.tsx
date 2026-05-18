import { useState, useEffect, useRef, useCallback, type FC } from "react";
import { useNavigate } from "react-router-dom";
import { RankingPanel } from "../components/RankingPanel";
import { submitRanking, type RankingSummary } from "../lib/rankings";

/* ─── Types ─── */
type Phase = "ready" | "waiting" | "playing" | "paused" | "done" | "cleared";

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface Brick {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  label: string;
  displayLabel: string;
  hp: number;
  maxHp: number;
}

interface Paddle {
  x: number;
  w: number;
  h: number;
  y: number;
}

interface GameState {
  ball: Ball;
  paddle: Paddle;
  bricks: Brick[];
  score: number;
  lives: number;
  level: number;
}

/* ─── Constants ─── */
const CW = 860; // canvas width
const CH = 580; // canvas height
const PADDLE_H = 10;
const PADDLE_W = 110;
const BALL_R = 7;
const BALL_SPEED = 15;
const FRAME_INTERVAL_MS = 1000 / 60;
const MAX_FRAME_DELTA = 2;
const GAME_DURATION = 90;
const BLOCK_SCORE = 100;
const COMBO_SCORE = 20;
const STAGE_CLEAR_SCORE = 1000;
const STAGE_CLEAR_MESSAGE = "\uCD95\uD558\uD569\uB2C8\uB2E4!";
const NEXT_STAGE_BUTTON = "\uB2E4\uC74C \uC2A4\uD14C\uC774\uC9C0";
const NEXT_STAGE_READY_MESSAGE = "\uB2E4\uC74C \uC77C\uC815\uC774 \uC900\uBE44\uB418\uC5C8\uC2B5\uB2C8\uB2E4.";
const STAGE_CLEAR_BONUS_LABEL = "\uBCF4\uB108\uC2A4";
// Google Calendar color palette
const BRICK_COLORS = {
  green:   { color: "#0f9d58", label_light: true },
  blue:    { color: "#4285f4", label_light: true },
  red:     { color: "#db4437", label_light: true },
  grape:   { color: "#7c3aed", label_light: true },
};

const CALENDAR_EVENTS = [
  "식목일", "Arbor Day", "노동절", "부처님오신날", "현충일",
  "Q2 Review", "Sprint 5", "All Hands", "OKR 검토", "런치 미팅",
  "코엑스 미팅", "Deploy", "Release v2", "Board Meeting", "1:1",
  "월간 리뷰", "채용 면접", "Team Outing", "Retro", "Planning",
  "Design Review", "고객 미팅", "파트너 콜", "Product Demo", "Offsite",
];

/* ─── CSS ─── */
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&family=Roboto:wght@300;400;500&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #F8FAFD; font-family: 'Roboto', sans-serif; overflow: hidden; }

  .gcal-root {
    display: flex; flex-direction: column;
    height: 100vh; background: #F8FAFD;
    border: 0;
    user-select: none;
  }

  /* ── Top nav ── */
  .gcal-topnav {
    display: flex; align-items: center;
    padding: 8px 16px; gap: 16px;
    border-bottom: 0;
    background: #F8FAFD;
    flex-shrink: 0; height: 64px;
    position: relative;
    z-index: 110;
  }
  .gcal-hamburger {
    width: 40px; height: 40px; border: none; background: none;
    border-radius: 50%; cursor: pointer; font-size: 18px;
    display: flex; align-items: center; justify-content: center;
    transition: background .2s;
  }
  .gcal-hamburger:hover { background: #f1f3f4; }
  .gcal-logo { display: flex; align-items: center; gap: 4px; margin-left: -10px; }
  .gcal-logo-icon {
    position: relative;
    width: 30px;
    height: 30px;
    border-radius: 5px;
    overflow: hidden;
    background: #fff;
    box-shadow: inset 0 0 0 1px rgba(60,64,67,.14);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    font-weight: 700;
    color: #4285f4;
  }
  .gcal-logo-icon::before,
  .gcal-logo-icon::after {
    content: "";
    position: absolute;
  }
  .gcal-logo-icon::before {
    top: 0;
    left: 0;
    right: 0;
    height: 8px;
    background: linear-gradient(90deg, #4285f4 0 50%, #1a73e8 50% 100%);
  }
  .gcal-logo-icon::after {
    right: 0;
    bottom: 0;
    width: 10px;
    height: 10px;
    background: linear-gradient(135deg, transparent 0 50%, #ea4335 50% 100%);
  }
  .gcal-logo-icon .logo-edge-left,
  .gcal-logo-icon .logo-edge-bottom {
    position: absolute;
    background: #34a853;
  }
  .gcal-logo-icon .logo-edge-left {
    left: 0;
    top: 8px;
    bottom: 0;
    width: 5px;
  }
  .gcal-logo-icon .logo-edge-bottom {
    left: 0;
    right: 10px;
    bottom: 0;
    height: 5px;
  }
  .gcal-logo-icon .logo-edge-right {
    position: absolute;
    top: 8px;
    right: 0;
    width: 5px;
    height: 17px;
    background: #fbbc04;
  }
  .gcal-logo-day {
    position: relative;
    z-index: 1;
    transform: translateY(2px);
  }
  .gcal-logo-text {
    font-family: 'Google Sans', sans-serif;
    font-size: 22px; font-weight: 400; color: #202124;
    letter-spacing: -0.5px;
  }

  /* Stats pills */
  .stats-row { display: flex; gap: 8px; margin-left: 42px; }
  .stat-pill {
    display: flex; align-items: center; gap: 6px;
    padding: 6px 14px; border-radius: 20px;
    border: 1.5px solid #dadce0;
    font-size: 14px; font-weight: 500; color: #202124;
    font-family: 'Google Sans', sans-serif;
    background: #fff;
  }
  .stat-pill .label { color: #5f6368; font-weight: 400; }
  .stat-pill .val   { color: #4285f4; font-weight: 700; }
  .stat-pill .val.green  { color: #0f9d58; }
  .stat-pill .val.orange { color: #ff5722; }
  .stat-pill .val.red    { color: #db4437; }

  .gcal-topnav-right { margin-left: auto; display: flex; align-items: center; gap: 8px; }
  .gcal-icon-btn {
    width: 34px; height: 34px; border-radius: 50%; border: none;
    background: none; cursor: pointer; color: #3c4043;
    display: flex; align-items: center; justify-content: center;
    transition: background .2s;
  }
  .gcal-icon-btn:hover { background: #f1f3f4; }
  .gcal-month-select {
    height: 36px;
    min-width: 104px;
    border: 1px solid #747775;
    border-radius: 24px;
    background: #fff;
    color: #202124;
    cursor: default;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    font-family: 'Google Sans', sans-serif;
    font-size: 14px;
    font-weight: 500;
  }
  .gcal-view-toggle {
    height: 36px;
    border: 1px solid #747775;
    border-radius: 24px;
    background: #fff;
    overflow: hidden;
    display: inline-flex;
  }
  .gcal-view-segment {
    width: 50px;
    border: 0;
    border-left: 1px solid #747775;
    background: transparent;
    color: #3c4043;
    display: grid;
    place-items: center;
    cursor: default;
  }
  .gcal-view-segment:first-child { border-left: 0; }
  .gcal-view-segment.active { background: #c2e7ff; color: #202124; }
  .gcal-ranking-btn {
    height: 34px;
    padding: 0 12px;
    border: 1px solid #dadce0;
    border-radius: 8px;
    background: #fff;
    color: #1a73e8;
    cursor: pointer;
    font-family: 'Google Sans', sans-serif;
    font-size: 13px;
    font-weight: 700;
  }
  .gcal-ranking-btn:hover { background: #f1f3f4; }
  .gcal-ranking-popover {
    position: fixed;
    top: 76px;
    right: 18px;
    z-index: 180;
    width: min(360px, calc(100vw - 24px));
  }

  /* ── Body ── */
  .gcal-body {
    display: flex; flex: 1; overflow: hidden;
    background: #F8FAFD;
    padding: 0 16px 16px 0;
    min-height: 0;
  }

  /* ── Sidebar ── */
  .gcal-sidebar {
    width: 260px; padding: 8px 18px 8px 20px;
    border-right: 0; flex-shrink: 0;
    background: #F8FAFD; overflow-y: auto;
  }
  .gcal-create-btn {
    display: flex; align-items: center; gap: 10px;
    background: #fff; border: 1px solid #dadce0;
    border-radius: 24px; padding: 10px 16px 10px 12px;
    cursor: pointer; font-family: 'Google Sans', sans-serif;
    font-size: 14px; font-weight: 500; color: #202124;
    width: 100%; margin-bottom: 12px;
    box-shadow: 0 1px 3px rgba(0,0,0,.15);
    transition: box-shadow .2s;
  }
  .gcal-create-btn:hover { box-shadow: 0 2px 8px rgba(0,0,0,.2); }

  /* Mini calendar */
  .mini-cal { margin-bottom: 16px; }
  .mini-cal-header {
    display: flex; align-items: center; justify-content: space-between;
    padding: 4px 0; margin-bottom: 4px;
  }
  .mini-cal-title { font-family: 'Google Sans', sans-serif; font-size: 13px; font-weight: 500; color: #202124; }
  .mini-cal-nav { background: none; border: none; cursor: pointer; color: #5f6368; font-size: 16px; padding: 2px 4px; border-radius: 50%; }
  .mini-cal-nav:hover { background: #f1f3f4; }
  .mini-cal-grid { display: grid; grid-template-columns: repeat(7,1fr); gap: 0; }
  .mini-day-head { text-align: center; font-size: 10px; color: #5f6368; padding: 2px 0; }
  .mini-day {
    text-align: center; font-size: 12px; color: #202124;
    padding: 3px 0; border-radius: 50%; cursor: pointer;
    line-height: 20px; width: 20px; margin: 1px auto;
    transition: background .15s;
  }
  .mini-day:hover { background: #f1f3f4; }
  .mini-day.today { background: #4285f4; color: #fff; font-weight: 700; }
  .mini-day.other-month { color: #dadce0; }

  .sidebar-section { font-size: 13px; font-weight: 500; color: #202124; padding: 8px 0 4px; }
  .sidebar-item {
    display: flex; align-items: center; gap: 10px;
    padding: 6px 8px; border-radius: 4px; cursor: pointer;
    font-size: 13px; color: #202124; transition: background .15s;
  }
  .sidebar-item:hover { background: #f1f3f4; }
  .sidebar-dot { width: 10px; height: 10px; border-radius: 50%; }

  /* ── Main calendar ── */
  .gcal-main {
    flex: 1; display: flex; flex-direction: column; overflow: hidden;
    position: relative;
    min-height: 0;
    background: #fff;
    border: 1px solid #e1e5ea;
    border-radius: 24px;
  }

  .gcal-side-apps {
    width: 52px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 20px 0 16px;
    background: #F8FAFD;
  }
  .side-apps-stack {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
  }
  .side-app-icon,
  .side-app-add,
  .side-app-collapse {
    width: 30px;
    height: 30px;
    border: 0;
    background: transparent;
    display: grid;
    place-items: center;
    border-radius: 50%;
    cursor: pointer;
    transition: background .15s;
  }
  .side-app-icon:hover,
  .side-app-add:hover,
  .side-app-collapse:hover {
    background: #e8eaed;
  }

  @media (max-width: 1366px) {
    .gcal-topnav {
      height: 56px;
      gap: 10px;
      padding: 6px 12px;
    }

    .gcal-hamburger {
      width: 34px;
      height: 34px;
    }

    .gcal-logo-text {
      font-size: 20px;
    }

    .stats-row {
      gap: 5px;
      margin-left: 20px;
    }

    .stat-pill {
      gap: 4px;
      padding: 5px 9px;
      font-size: 13px;
    }

    .gcal-topnav-right {
      gap: 5px;
    }

    .gcal-icon-btn,
    .gcal-ranking-btn {
      height: 32px;
    }

    .gcal-icon-btn {
      width: 32px;
    }

    .gcal-month-select {
      min-width: 88px;
      height: 32px;
      font-size: 13px;
    }

    .gcal-view-toggle {
      height: 32px;
    }

    .gcal-view-segment {
      width: 42px;
    }

    .gcal-body {
      padding: 0 10px 10px 0;
    }

    .gcal-sidebar {
      width: 220px;
      padding: 6px 12px 6px 14px;
    }

    .gcal-create-btn {
      margin-bottom: 8px;
      padding: 8px 14px 8px 10px;
    }

    .mini-cal {
      margin-bottom: 10px;
    }

    .sidebar-item {
      padding: 4px 7px;
      font-size: 12px;
    }

    .gcal-side-apps {
      width: 44px;
      padding-top: 14px;
    }

    .side-apps-stack {
      gap: 18px;
    }
  }
  .side-app-divider {
    width: 24px;
    height: 1px;
    background: #e0e3e7;
  }
  .side-app-add {
    color: #202124;
    font-size: 24px;
    line-height: 1;
  }
  .side-app-collapse {
    margin-top: auto;
    color: #5f6368;
    font-size: 24px;
    line-height: 1;
  }

  /* Day headers */
  .cal-day-headers {
    display: grid; grid-template-columns: repeat(7,1fr);
    border-bottom: 1px solid #dadce0;
    background: #fff; flex-shrink: 0;
  }
  .cal-day-col-header {
    text-align: center; padding: 8px 4px 6px;
    border-right: 1px solid #dadce0;
    font-size: 11px; color: #5f6368; font-weight: 500;
  }
  .cal-day-col-header:last-child { border-right: none; }
  .cal-day-num {
    display: inline-flex; align-items: center; justify-content: center;
    width: 28px; height: 28px; border-radius: 50%;
    font-family: 'Google Sans', sans-serif; font-size: 14px;
    font-weight: 400; color: #202124;
    margin: 0 auto 2px; cursor: pointer;
  }
  .cal-day-num.today { background: transparent; color: #202124; font-weight: 400; }
  .cal-day-num.other-month { color: #5f6368; }

  /* ── CANVAS wrapper ── */
  .canvas-wrapper {
    flex: 1; min-height: 0; position: relative; overflow: hidden; background: #fff;
  }
  .game-canvas {
    display: block; width: 100%; height: 100%;
  }

  /* ── Overlay ── */
  .gcal-overlay {
    position: fixed;
    top: 64px;
    right: 0;
    bottom: 0;
    left: 0;
    background: rgba(255,255,255,.32);
    backdrop-filter: blur(2.5px);
    display: flex; align-items: flex-start; justify-content: center;
    z-index: 50;
  }
  .gcal-work-overlay {
    position: fixed;
    top: 64px;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 45;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255,255,255,.28);
    backdrop-filter: blur(2.5px);
  }
  .gcal-work-btn {
    min-width: 154px;
    height: 44px;
    border: 1px solid #4285f4;
    border-radius: 6px;
    background: #4285f4;
    color: #fff;
    font-family: 'Google Sans', sans-serif;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 14px 34px rgba(66,133,244,.28);
  }
  .gcal-overlay-card {
    width: min(400px, calc(100vw - 24px));
    background: #f0f4fb;
    border-radius: 24px;
    box-shadow: 0 2px 12px rgba(60,64,67,.24), 0 8px 28px rgba(60,64,67,.16);
    border: 1px solid rgba(218,220,224,.9);
    color: #202124;
    height: 300px;
    overflow: hidden;
    padding: 18px 22px 20px;
    text-align: left;
    margin-top: calc((100vh - 64px - 300px) / 2 - 100px);
  }
  .overlay-card-actions {
    display: flex;
    justify-content: flex-end;
    gap: 14px;
    margin-bottom: 12px;
  }
  .overlay-icon-btn {
    width: 28px;
    height: 28px;
    border: 0;
    background: transparent;
    color: #3c4043;
    cursor: pointer;
    font-size: 26px;
    line-height: 1;
    display: grid;
    place-items: center;
  }
  .overlay-icon-btn.small {
    font-size: 20px;
    opacity: .34;
    cursor: default;
    pointer-events: none;
  }
  .overlay-event-grid {
    display: grid;
    grid-template-columns: 28px 1fr;
    column-gap: 16px;
    row-gap: 12px;
    align-items: start;
  }
  .overlay-color-dot {
    width: 16px;
    height: 16px;
    margin: 10px auto 0;
    border-radius: 5px;
    background: #0f9d58;
  }
  .overlay-title {
    font-family: 'Google Sans', sans-serif;
    font-size: 23px; font-weight: 400; color: #202124; margin-bottom: 7px;
  }
  .overlay-date { font-size: 14px; color: #202124; }
  .overlay-row-icon {
    color: #3c4043;
    font-size: 20px;
    line-height: 1;
    text-align: center;
  }
  .overlay-row-main {
    font-size: 15px;
    color: #202124;
    line-height: 1.35;
  }
  .overlay-row-sub {
    margin-top: 4px;
    font-size: 13px;
    color: #5f6368;
  }
  .overlay-score-line {
    margin-top: 7px;
    color: #1A1A1A;
    font-family: 'Google Sans', sans-serif;
    font-size: 15px;
    font-weight: 700;
  }
  .overlay-score-meta {
    margin-top: 4px;
    color: #5f6368;
    font-size: 13px;
    font-weight: 500;
  }
  .overlay-footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 14px;
  }
  .overlay-icon { display: none; }
  .overlay-sub { font-size: 14px; color: #5f6368; margin-bottom: 24px; line-height: 1.6; }
  .overlay-stats {
    display: grid; grid-template-columns: repeat(3,1fr); gap: 6px; margin-bottom: 12px;
    grid-column: 1 / -1;
    margin-top: 12px;
  }
  .overlay-stat { background: #f8f9fa; border-radius: 8px; padding: 7px 6px; }
  .overlay-stat-val { font-family: 'Google Sans', sans-serif; font-size: 17px; font-weight: 700; color: #4285f4; }
  .overlay-stat-label { font-size: 10px; color: #5f6368; margin-top: 1px; }

  .gcal-btn {
    background: #4285f4; color: #fff; border: none; border-radius: 6px;
    padding: 9px 22px; font-size: 13px; font-weight: 500;
    cursor: pointer; font-family: 'Google Sans', sans-serif;
    transition: background .2s, box-shadow .2s; margin: 0 6px;
  }
  .gcal-btn:hover { background: #3367d6; box-shadow: 0 2px 8px rgba(66,133,244,.4); }
  .gcal-btn.outlined {
    background: #fff; color: #4285f4; border: 1.5px solid #4285f4;
  }
  .gcal-btn.outlined:hover { background: #e8f0fe; }

  /* Lives */
  .lives-row { display: flex; gap: 4px; align-items: center; }
  .life-dot {
    width: 10px; height: 10px; border-radius: 50%; background: #db4437;
    transition: opacity .3s;
  }
  .life-dot.empty { opacity: .2; }

  .pause-hint {
    position: absolute; bottom: 8px; right: 12px;
    font-size: 11px; color: #9aa0a6;
  }
`;

/* ─── Helpers ─── */
function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function truncateEventLabel(label: string, width: number): string {
  const maxChars = Math.max(4, Math.floor((width - 10) / 7));
  return label.length > maxChars ? `${label.slice(0, maxChars - 1)}...` : label;
}

function getHiDpiContext(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): CanvasRenderingContext2D {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  const pixelWidth = Math.max(1, Math.floor(width * dpr));
  const pixelHeight = Math.max(1, Math.floor(height * dpr));

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function buildBricks(cw: number, ch: number): Brick[] {
  const cols = 7;
  const marginX = 2;
  const gapX = 3;
  const calendarRows = 5;
  const visibleRows = 2;
  const lanesPerRow = 4;
  const brickCount = 20;
  const bw = (cw - marginX * 2 - gapX * (cols - 1)) / cols;
  const bh = 22;
  const rowH = ch / calendarRows;
  const laneTop = 50;
  const laneGap = 7;

  const colorKeys = Object.keys(BRICK_COLORS) as (keyof typeof BRICK_COLORS)[];
  const bricks: Brick[] = [];
  const slots = Array.from({ length: visibleRows * lanesPerRow * cols }, (_, index) => {
    const dayCol = index % cols;
    const laneIndex = Math.floor(index / cols) % lanesPerRow;
    const calendarRow = Math.floor(index / (cols * lanesPerRow));

    return {
      col: dayCol,
      y: calendarRow * rowH + laneTop + laneIndex * (bh + laneGap),
    };
  }).sort(() => Math.random() - 0.5);

  slots.slice(0, brickCount).forEach((slot, index) => {
    const colorKey = colorKeys[index % colorKeys.length];
    const color = BRICK_COLORS[colorKey].color;
    const label = randomItem(CALENDAR_EVENTS);
    bricks.push({
      id: `${index}-${slot.col}`,
      x: marginX + slot.col * (bw + gapX),
      y: slot.y,
      w: bw,
      h: bh,
      color,
      label,
      displayLabel: truncateEventLabel(label, bw),
      hp: 1,
      maxHp: 1,
    });
  });

  return bricks;
}

function makePaddle(cw: number, ch: number): Paddle {
  return { x: cw / 2 - PADDLE_W / 2, w: PADDLE_W, h: PADDLE_H, y: ch - 24 };
}

function makeBall(cw: number, ch: number, paddle?: Paddle): Ball {
  const angle = (Math.random() * 60 + 60) * (Math.PI / 180);
  const spawnPaddle = paddle ?? makePaddle(cw, ch);
  return {
    x: spawnPaddle.x + spawnPaddle.w / 2,
    y: spawnPaddle.y - BALL_R - 3,
    vx: BALL_SPEED * Math.cos(angle),
    vy: -BALL_SPEED * Math.sin(angle),
    radius: BALL_R,
  };
}

/* ─── Mini calendar data ─── */
const TODAY = new Date(2026, 3, 16); // April 16 2026

function getMiniCalDays(): { day: number; isToday: boolean; isOtherMonth: boolean }[] {
  const year = 2026, month = 3; // April
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev  = new Date(year, month, 0).getDate();
  const days = [];
  for (let i = 0; i < firstDow; i++) {
    days.push({ day: daysInPrev - firstDow + 1 + i, isToday: false, isOtherMonth: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    days.push({ day: d, isToday: d === TODAY.getDate(), isOtherMonth: false });
  }
  const remaining = 35 - days.length;
  for (let i = 1; i <= remaining; i++) {
    days.push({ day: i, isToday: false, isOtherMonth: true });
  }
  return days;
}

/* ─── Calendar grid header ─── */
const CAL_HEADER_DAYS: { dow: string; date: number; isToday: boolean }[] = [
  { dow: "SUN", date: 12, isToday: false },
  { dow: "MON", date: 13, isToday: false },
  { dow: "TUE", date: 14, isToday: false },
  { dow: "WED", date: 15, isToday: false },
  { dow: "THU", date: 16, isToday: true },
  { dow: "FRI", date: 17, isToday: false },
  { dow: "SAT", date: 18, isToday: false },
];

/* ─── Draw ─── */
function drawFrame(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  state: GameState,
  phase: Phase,
): void {
  ctx.clearRect(0, 0, cw, ch);

  // Background grid lines (calendar rows)
  ctx.strokeStyle = "#dadce0";
  ctx.lineWidth = 1;
  const rowH = ch / 5;
  for (let r = 1; r <= 4; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rowH);
    ctx.lineTo(cw, r * rowH);
    ctx.stroke();
  }
  const colW = cw / 7;
  for (let c = 1; c <= 6; c++) {
    ctx.beginPath();
    ctx.moveTo(c * colW, 0);
    ctx.lineTo(c * colW, ch);
    ctx.stroke();
  }

  // Calendar day numbers
  ctx.font = "12px 'Google Sans', Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const firstVisibleDay = 12;
  const daysInMonth = 30;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 7; c++) {
      const dateIndex = firstVisibleDay + r * 7 + c;
      const isCurrentMonth = dateIndex <= daysInMonth;
      const day = isCurrentMonth ? dateIndex : dateIndex - daysInMonth;
      const x = c * colW + colW - 22;
      const y = r * rowH + 22;

      ctx.fillStyle = isCurrentMonth ? "#3c4043" : "#9aa0a6";
      ctx.font = "12px 'Google Sans', Roboto, sans-serif";

      ctx.fillText(String(day), x, y);
    }
  }

  // Bricks
  state.bricks.forEach(b => {
    const radius = 3;
    ctx.beginPath();
    ctx.moveTo(b.x + radius, b.y);
    ctx.lineTo(b.x + b.w - radius, b.y);
    ctx.quadraticCurveTo(b.x + b.w, b.y, b.x + b.w, b.y + radius);
    ctx.lineTo(b.x + b.w, b.y + b.h - radius);
    ctx.quadraticCurveTo(b.x + b.w, b.y + b.h, b.x + b.w - radius, b.y + b.h);
    ctx.lineTo(b.x + radius, b.y + b.h);
    ctx.quadraticCurveTo(b.x, b.y + b.h, b.x, b.y + b.h - radius);
    ctx.lineTo(b.x, b.y + radius);
    ctx.quadraticCurveTo(b.x, b.y, b.x + radius, b.y);
    ctx.closePath();
    ctx.fillStyle = b.color;
    ctx.fill();

    // Label
    ctx.fillStyle = "#fff";
    ctx.font = "700 12px 'Google Sans', Roboto, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(b.displayLabel, b.x + 6, b.y + b.h / 2);
  });

  // Paddle
  const p = state.paddle;
  const pr = 5;
  ctx.beginPath();
  ctx.moveTo(p.x + pr, p.y);
  ctx.lineTo(p.x + p.w - pr, p.y);
  ctx.quadraticCurveTo(p.x + p.w, p.y, p.x + p.w, p.y + pr);
  ctx.lineTo(p.x + p.w, p.y + p.h - pr);
  ctx.quadraticCurveTo(p.x + p.w, p.y + p.h, p.x + p.w - pr, p.y + p.h);
  ctx.lineTo(p.x + pr, p.y + p.h);
  ctx.quadraticCurveTo(p.x, p.y + p.h, p.x, p.y + p.h - pr);
  ctx.lineTo(p.x, p.y + pr);
  ctx.quadraticCurveTo(p.x, p.y, p.x + pr, p.y);
  ctx.closePath();
  ctx.fillStyle = "#4285f4";
  ctx.fill();

  // Ball
  if (phase === "playing" || phase === "paused") {
    const ball = state.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#4285f4";
    ctx.fill();

    // Shadow
    ctx.beginPath();
    ctx.arc(ball.x + 2, ball.y + 2, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.fill();

    // Redraw ball on top
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#4285f4";
    ctx.fill();
  }
}

/* ─── Main Component ─── */
const CalendarBrickBreak: FC = () => {
  const navigate = useNavigate();
  const canvasRef     = useRef<HTMLCanvasElement>(null);
  const stateRef      = useRef<GameState | null>(null);
  const phaseRef      = useRef<Phase>("ready");
  const rafRef        = useRef<number>(0);
  const mouseXRef     = useRef<number>(0);
  const cw            = useRef<number>(CW);
  const ch            = useRef<number>(CH);

  const [phase, setPhase]         = useState<Phase>("ready");
  const [score, setScore]         = useState<number>(0);
  const [lives, setLives]         = useState<number>(3);
  const [wpm, setWpm]             = useState<number>(0);
  const [accuracy, setAccuracy]   = useState<number>(100);
  const [timeLeft, setTimeLeft]   = useState<number>(GAME_DURATION);
  const [bricksLeft, setBricksLeft] = useState<number>(0);
  const [totalHitCount, setTotalHitCount] = useState<number>(0);
  const [stage, setStage] = useState<number>(1);
  const [showRanking, setShowRanking] = useState<boolean>(false);
  const [rankingSummary, setRankingSummary] = useState<RankingSummary | null>(null);
  const [savingRanking, setSavingRanking] = useState<boolean>(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTime = useRef<number>(0);
  const hitsRef   = useRef<number>(0);
  const totalHits = useRef<number>(0);
  const comboRef = useRef<number>(0);
  const stageRef = useRef<number>(1);
  const submittedScoreRef = useRef<number | null>(null);
  const bricksLeftRef = useRef<number>(0);
  const wpmRef = useRef<number>(0);
  const accuracyRef = useRef<number>(100);
  const lastMetricsAtRef = useRef<number>(0);
  const lastFrameAtRef = useRef<number>(0);
  const ballLaunchedRef = useRef<boolean>(false);
  const loopRef = useRef<FrameRequestCallback>(() => undefined);

  const miniCalDays = getMiniCalDays();

  const advanceStage = useCallback((
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    gs: GameState,
  ) => {
    const nextBricks = buildBricks(W, H);

    gs.bricks = nextBricks;
    gs.ball = makeBall(W, H, gs.paddle);
    gs.level += 1;
    comboRef.current = 0;
    stageRef.current = gs.level;
    ballLaunchedRef.current = false;
    bricksLeftRef.current = nextBricks.length;
    setStage(gs.level);
    setBricksLeft(nextBricks.length);
    drawFrame(ctx, W, H, gs, "playing");
  }, []);

  /* ── Resize canvas ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wrapper = canvas.parentElement!;
    const resize = () => {
      cw.current = wrapper.clientWidth;
      ch.current = wrapper.clientHeight;
      if (stateRef.current) {
        stateRef.current.paddle.y = ch.current - 24;
        const ctx = getHiDpiContext(canvas, cw.current, ch.current);
        drawFrame(ctx, cw.current, ch.current, stateRef.current, phaseRef.current);
      }
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(wrapper);
    window.addEventListener("resize", resize);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  /* ── Draw ready state ── */
  useEffect(() => {
    if (phase !== "ready") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = getHiDpiContext(canvas, cw.current, ch.current);
    const initBricks  = buildBricks(cw.current, ch.current);
    const initPaddle  = makePaddle(cw.current, ch.current);
    const initBall    = makeBall(cw.current, ch.current);
    stateRef.current  = { ball: initBall, paddle: initPaddle, bricks: initBricks, score: 0, lives: 3, level: 1 };
    bricksLeftRef.current = initBricks.length;
    setBricksLeft(initBricks.length);
    drawFrame(ctx, cw.current, ch.current, stateRef.current, "ready");
  }, [phase]);

  /* ── Mouse / touch tracking ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onMove = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      mouseXRef.current = ((clientX - rect.left) / rect.width) * cw.current;
    };
    const onMouseMove = (e: MouseEvent) => onMove(e.clientX);
    const onTouchMove = (e: TouchEvent) => { e.preventDefault(); onMove(e.touches[0].clientX); };
    const launchBall = () => {
      if (phaseRef.current === "playing") {
        ballLaunchedRef.current = true;
      }
    };
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("pointerdown", launchBall);
    return () => {
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("pointerdown", launchBall);
    };
  }, []);

  /* ── Keyboard ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (phaseRef.current === "playing") {
          phaseRef.current = "paused";
          setPhase("paused");
          cancelAnimationFrame(rafRef.current);
        } else if (phaseRef.current === "paused") {
          phaseRef.current = "playing";
          setPhase("playing");
          lastFrameAtRef.current = 0;
          rafRef.current = requestAnimationFrame(loopRef.current);
        } else if (phaseRef.current === "cleared") {
          const canvas = canvasRef.current;
          const gs = stateRef.current;
          if (!canvas || !gs) return;
          const W = cw.current;
          const H = ch.current;
          const ctx = canvas.getContext("2d")!;
          phaseRef.current = "playing";
          setPhase("playing");
          advanceStage(ctx, W, H, gs);
          lastFrameAtRef.current = 0;
          rafRef.current = requestAnimationFrame(loopRef.current);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ── Game loop ── */
  const loop = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stateRef.current) return;
    if (phaseRef.current !== "playing") return;

    const frameNow = performance.now();
    const previousFrameAt = lastFrameAtRef.current;
    const frameDelta = Math.min(
      MAX_FRAME_DELTA,
      previousFrameAt > 0
        ? (frameNow - previousFrameAt) / FRAME_INTERVAL_MS
        : 1
    );
    lastFrameAtRef.current = frameNow;

    const W = cw.current;
    const H = ch.current;
    const ctx = canvas.getContext("2d")!;
    const gs = stateRef.current;

    // Move paddle
    const halfW = gs.paddle.w / 2;
    const targetX = Math.max(0, Math.min(W - gs.paddle.w, mouseXRef.current - halfW));
    gs.paddle.x += (targetX - gs.paddle.x) * 0.2;

    if (!ballLaunchedRef.current) {
      gs.ball.x = gs.paddle.x + gs.paddle.w / 2;
      gs.ball.y = gs.paddle.y - BALL_R - 3;
      drawFrame(ctx, W, H, gs, "playing");
      rafRef.current = requestAnimationFrame(loopRef.current);
      return;
    }

    const prevBallX = gs.ball.x;
    const prevBallY = gs.ball.y;

    // Move ball
    gs.ball.x += gs.ball.vx * frameDelta;
    gs.ball.y += gs.ball.vy * frameDelta;

    // Wall collisions
    if (gs.ball.x - BALL_R < 0)  { gs.ball.x = BALL_R;  gs.ball.vx *= -1; }
    if (gs.ball.x + BALL_R > W)  { gs.ball.x = W - BALL_R; gs.ball.vx *= -1; }
    if (gs.ball.y - BALL_R < 0)  { gs.ball.y = BALL_R;  gs.ball.vy *= -1; }

    // Paddle collision
    const p = gs.paddle;
    const prevBallBottom = prevBallY + BALL_R;
    const nextBallBottom = gs.ball.y + BALL_R;
    const crossedPaddleTop = prevBallBottom <= p.y && nextBallBottom >= p.y;
    const interpolation = crossedPaddleTop
      ? (p.y - prevBallBottom) / Math.max(nextBallBottom - prevBallBottom, 1)
      : 1;
    const hitX = prevBallX + (gs.ball.x - prevBallX) * interpolation;

    if (gs.ball.vy > 0 && crossedPaddleTop && hitX >= p.x && hitX <= p.x + p.w) {
      gs.ball.x = hitX;
      gs.ball.y = p.y - BALL_R;
      gs.ball.vy = -Math.abs(gs.ball.vy);
      const hitPos = (hitX - p.x) / p.w - 0.5; // -0.5 to 0.5
      const speed  = Math.sqrt(gs.ball.vx ** 2 + gs.ball.vy ** 2);
      const angle  = hitPos * 1.4; // max angle
      gs.ball.vx   = speed * Math.sin(angle);
      gs.ball.vy   = -speed * Math.cos(angle);
      hitsRef.current++;
    }

    // Ball lost
    if (gs.ball.y - BALL_R > H) {
      const newLives = gs.lives - 1;
      gs.lives = newLives;
      setLives(newLives);
      if (newLives <= 0) {
        gs.score += gs.lives * 500;
        setScore(gs.score);
        setTotalHitCount(totalHits.current);
        phaseRef.current = "done";
        setPhase("done");
        clearInterval(timerRef.current!);
        return;
      }
      // Reset ball
      const newBall = makeBall(W, H, gs.paddle);
      gs.ball = newBall;
      ballLaunchedRef.current = false;
      comboRef.current = 0;
    }

    // Brick collisions
    gs.bricks = gs.bricks.filter(b => {
      const hit =
        gs.ball.x + BALL_R > b.x &&
        gs.ball.x - BALL_R < b.x + b.w &&
        gs.ball.y + BALL_R > b.y &&
        gs.ball.y - BALL_R < b.y + b.h;

      if (hit) {
        totalHits.current++;
        const overlapL = gs.ball.x + BALL_R - b.x;
        const overlapR = b.x + b.w - (gs.ball.x - BALL_R);
        const overlapT = gs.ball.y + BALL_R - b.y;
        const overlapB = b.y + b.h - (gs.ball.y - BALL_R);
        const minOverlap = Math.min(overlapL, overlapR, overlapT, overlapB);
        if (minOverlap === overlapL || minOverlap === overlapR) gs.ball.vx *= -1;
        else gs.ball.vy *= -1;

        const pts = BLOCK_SCORE + comboRef.current * COMBO_SCORE;
        comboRef.current++;
        gs.score += pts;
        setScore(gs.score);
        return false;
      }
      return true;
    });

    const remainingBricks = gs.bricks.length;
    if (remainingBricks <= 0) {
      gs.score += STAGE_CLEAR_SCORE;
      comboRef.current = 0;
      ballLaunchedRef.current = false;
      bricksLeftRef.current = 0;
      setScore(gs.score);
      setBricksLeft(0);
      phaseRef.current = "cleared";
      setPhase("cleared");
      drawFrame(ctx, W, H, gs, "paused");
      return;
    }

    if (bricksLeftRef.current !== remainingBricks) {
      bricksLeftRef.current = remainingBricks;
      setBricksLeft(remainingBricks);
    }

    const now = Date.now();
    if (now - lastMetricsAtRef.current > 300) {
      lastMetricsAtRef.current = now;

      const elapsed = (now - startTime.current) / 1000 / 60;
      if (elapsed > 0) {
        const nextWpm = Math.round(hitsRef.current / elapsed);
        if (wpmRef.current !== nextWpm) {
          wpmRef.current = nextWpm;
          setWpm(nextWpm);
        }
      }

      if (totalHits.current > 0) {
        const nextAccuracy = Math.round((hitsRef.current / totalHits.current) * 100);
        if (accuracyRef.current !== nextAccuracy) {
          accuracyRef.current = nextAccuracy;
          setAccuracy(nextAccuracy);
        }
      }
    }

    drawFrame(ctx, W, H, gs, "playing");
    rafRef.current = requestAnimationFrame(loopRef.current);
  }, []);

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  /* ── Start game ── */
  const startGame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    cancelAnimationFrame(rafRef.current);
    clearInterval(timerRef.current!);

    const newBricks  = buildBricks(cw.current, ch.current);
    const newPaddle  = makePaddle(cw.current, ch.current);
    const newBall    = makeBall(cw.current, ch.current, newPaddle);

    stateRef.current = { ball: newBall, paddle: newPaddle, bricks: newBricks, score: 0, lives: 3, level: 1 };
    mouseXRef.current = cw.current / 2;
    hitsRef.current   = 0;
    totalHits.current = 0;
    setTotalHitCount(0);
    comboRef.current = 0;
    stageRef.current = 1;
    startTime.current = Date.now();
    bricksLeftRef.current = newBricks.length;
    wpmRef.current = 0;
    accuracyRef.current = 100;
    lastMetricsAtRef.current = 0;
    lastFrameAtRef.current = 0;
    ballLaunchedRef.current = false;

    setScore(0); setLives(3); setWpm(0); setAccuracy(100);
    setTimeLeft(GAME_DURATION); setBricksLeft(newBricks.length); setStage(1);
    setRankingSummary(null);
    setSavingRanking(false);
    submittedScoreRef.current = null;

    phaseRef.current = "playing";
    setPhase("playing");

    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (phaseRef.current !== "playing") return t;
        if (t <= 1) {
          clearInterval(timerRef.current!);
          if (stateRef.current) {
            stateRef.current.score += stateRef.current.lives * 500;
            setScore(stateRef.current.score);
          }
          setTotalHitCount(totalHits.current);
          phaseRef.current = "done";
          setPhase("done");
          cancelAnimationFrame(rafRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    lastFrameAtRef.current = 0;
    rafRef.current = requestAnimationFrame(loopRef.current);
  };

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      clearInterval(timerRef.current!);
    };
  }, []);

  useEffect(() => {
    if (phase !== "done") return;
    if (score <= 0 || submittedScoreRef.current === score) return;

    submittedScoreRef.current = score;
    const completedCount = Math.max(0, totalHits.current);
    const timeoutId = window.setTimeout(() => {
      setSavingRanking(true);
      void submitRanking({
        gameType: "calendar",
        score,
        accuracy,
        durationSec: GAME_DURATION - timeLeft,
        completedCount,
        metadata: { phase, wpm, lives, stage },
      }).then((summary) => {
        if (summary) setRankingSummary(summary);
      }).finally(() => setSavingRanking(false));
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [accuracy, lives, phase, score, stage, timeLeft, wpm]);

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2,"0")}:${String(s % 60).padStart(2,"0")}`;

  const timerClass = timeLeft <= 10 ? "red" : timeLeft <= 20 ? "orange" : "green";

  return (
    <>
      <style>{css}</style>
      <div className="gcal-root">

        {/* ── Top nav ── */}
        <div className="gcal-topnav">
          <button className="gcal-hamburger">☰</button>
          <div className="gcal-logo">
            <div className="gcal-logo-icon" aria-hidden="true">
              <span className="logo-edge-left" />
              <span className="logo-edge-bottom" />
              <span className="logo-edge-right" />
              <span className="gcal-logo-day">16</span>
            </div>
            <span className="gcal-logo-text">Calendar</span>
          </div>

          {/* Stats */}
          <div className="stats-row">
            <div className="stat-pill">
              <span className="label">Score:</span>
              <span className="val" style={{ color: "#f4b400" }}>{score.toLocaleString()}</span>
            </div>
            <div className="stat-pill">
              <span className="label">Stage:</span>
              <span className="val">{stage}</span>
            </div>
            <div className="stat-pill">
              <span className="label">Blocks:</span>
              <span className="val">{bricksLeft}</span>
            </div>
            <div className="stat-pill">
              <span>⏱</span>
              <span className={`val ${timerClass}`}>{formatTime(timeLeft)}</span>
            </div>
            <div className="stat-pill">
              <span className="label">Lives:</span>
              <div className="lives-row">
                {[0,1,2].map(i => (
                  <div key={i} className={`life-dot${i >= lives ? " empty" : ""}`} />
                ))}
              </div>
            </div>
          </div>

          <div className="gcal-topnav-right">
            <button type="button" className="gcal-icon-btn" aria-label="검색">
              <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" strokeWidth="2.4" />
                <path d="M16 16l4 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
            <button type="button" className="gcal-icon-btn" aria-label="도움말">
              <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="M9.5 9a2.7 2.7 0 015.1 1.2c0 2-2.6 2.2-2.6 4.1" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="12" cy="17.4" r="1.1" fill="currentColor" />
              </svg>
            </button>
            <button type="button" className="gcal-icon-btn" aria-label="설정">
              <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 8.2a3.8 3.8 0 100 7.6 3.8 3.8 0 000-7.6z" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="M19.4 13.5a7.5 7.5 0 000-3l2-1.5-2-3.5-2.4 1a8 8 0 00-2.6-1.5L14 2.4h-4l-.4 2.6A8 8 0 007 6.5l-2.4-1-2 3.5 2 1.5a7.5 7.5 0 000 3l-2 1.5 2 3.5 2.4-1a8 8 0 002.6 1.5l.4 2.6h4l.4-2.6a8 8 0 002.6-1.5l2.4 1 2-3.5-2-1.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
            </button>
            <button type="button" className="gcal-month-select" aria-label="월 보기">
              Month
              <svg width="10" height="7" viewBox="0 0 10 7" aria-hidden="true">
                <path d="M1 1.5l4 4 4-4" fill="none" stroke="#174ea6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div className="gcal-view-toggle" aria-hidden="true">
              <button type="button" className="gcal-view-segment active" tabIndex={-1}>
                <svg width="21" height="21" viewBox="0 0 24 24">
                  <rect x="5" y="6.5" width="14" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M8 4v4M16 4v4M5 10h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
              <button type="button" className="gcal-view-segment" tabIndex={-1}>
                <svg width="21" height="21" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.2" />
                  <path d="M8.5 12l2.4 2.5 4.8-5.2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
            <button className="gcal-ranking-btn" onClick={() => setShowRanking((isOpen) => !isOpen)}>
              랭킹
            </button>
            <button
              type="button"
              className="gcal-icon-btn close-btn"
              aria-label="닫기"
              title="메인으로"
              onClick={() => {
                cancelAnimationFrame(rafRef.current);
                clearInterval(timerRef.current!);
                navigate("/");
              }}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        {/* ── Body ── */}
        {showRanking && (
          <div className="gcal-ranking-popover">
            <RankingPanel
              gameType="calendar"
              currentScore={phase === "done" ? score : undefined}
              variant="calendar"
              onClose={() => setShowRanking(false)}
            />
          </div>
        )}

        <div className="gcal-body">

          {/* ── Sidebar ── */}
          <div className="gcal-sidebar">
            <button className="gcal-create-btn">
              <span style={{ fontSize: 20, color: "#4285f4" }}>+</span>
              Create
              <span style={{ marginLeft: "auto", color: "#5f6368", fontSize: 12 }}>▾</span>
            </button>

            {/* Mini calendar */}
            <div className="mini-cal">
              <div className="mini-cal-header">
                <span className="mini-cal-title">April 2026</span>
                <div style={{ display:"flex", gap:2 }}>
                  <button className="mini-cal-nav">‹</button>
                  <button className="mini-cal-nav">›</button>
                </div>
              </div>
              <div className="mini-cal-grid">
                {["S","M","T","W","T","F","S"].map((d, i) => (
                  <div key={i} className="mini-day-head">{d}</div>
                ))}
                {miniCalDays.map((d, i) => (
                  <div
                    key={i}
                    className={`mini-day${d.isToday ? " today" : ""}${d.isOtherMonth ? " other-month" : ""}`}
                  >{d.day}</div>
                ))}
              </div>
            </div>

            <button
              style={{ background: "none", border: "none", cursor: "pointer", width: "100%", padding: "6px 8px",
                display: "flex", alignItems: "center", gap: 8, color: "#5f6368", fontSize: 13, borderRadius: 4 }}
            >
              👤 Search for people
            </button>

            <div style={{ marginTop: 12, marginBottom: 4, fontSize: 11, color: "#5f6368", fontWeight: 500, padding: "4px 8px" }}>
              My calendars
            </div>
            {[
              { color: "#4285f4", label: "John" },
              { color: "#0f9d58", label: "Birthdays" },
              { color: "#db4437", label: "Reminders" },
            ].map(item => (
              <div key={item.label} className="sidebar-item">
                <div className="sidebar-dot" style={{ background: item.color }} />
                <span style={{ fontSize: 13 }}>{item.label}</span>
              </div>
            ))}

            <div style={{ marginTop: 8, marginBottom: 4, fontSize: 11, color: "#5f6368", fontWeight: 500, padding: "4px 8px" }}>
              Other calendars
            </div>
            {[
              { color: "#8e24aa", label: "Holidays in KR" },
              { color: "#f6bf26", label: "Task" },
            ].map(item => (
              <div key={item.label} className="sidebar-item">
                <div className="sidebar-dot" style={{ background: item.color }} />
                <span style={{ fontSize: 13 }}>{item.label}</span>
              </div>
            ))}
          </div>

          {/* ── Main area ── */}
          <div className="gcal-main">
            {/* Day headers */}
            <div className="cal-day-headers">
              {CAL_HEADER_DAYS.map(d => (
                <div key={d.dow} className="cal-day-col-header">
                  <div style={{ fontSize: 11, marginBottom: 2 }}>{d.dow}</div>
                  <div className={`cal-day-num${d.isToday ? " today" : ""}`}>{d.date}</div>
                </div>
              ))}
            </div>

            {/* Canvas */}
            <div className="canvas-wrapper">
              <canvas ref={canvasRef} className="game-canvas" />

              {/* Pause hint */}
              {phase === "playing" && (
                <div className="pause-hint">Space 키로 일시정지하세요</div>
              )}

              {/* ── Ready overlay ── */}
              {phase === "ready" && (
                <div className="gcal-overlay">
                  <div className="gcal-overlay-card">
                    <div className="overlay-card-actions">
                      <button className="overlay-icon-btn small" aria-label="Delete">🗑</button>
                      <button className="overlay-icon-btn small" aria-label="More">⋮</button>
                      <button
                        className="overlay-icon-btn"
                        aria-label="Close"
                        onClick={() => {
                          phaseRef.current = "waiting";
                          setPhase("waiting");
                        }}
                      >
                        ×
                      </button>
                    </div>
                    <div className="overlay-event-grid">
                      <div className="overlay-color-dot" />
                      <div>
                        <div className="overlay-title">일정 정리 미니게임</div>
                        <div className="overlay-date">Thursday, April 16</div>
                      </div>
                      <div className="overlay-row-icon">☰</div>
                      <div>
                        <div className="overlay-row-main">캘린더 일정 깨기</div>
                        <div className="overlay-row-sub">마우스로 패들을 움직여 밀린 일정을 정리하세요.</div>
                      </div>
                      <div className="overlay-row-icon">▣</div>
                      <div className="overlay-row-main">Space 키로 일시정지하세요</div>
                      <div className="overlay-row-icon">▣</div>
                      <div className="overlay-row-main">업무 캘린더</div>
                    </div>
                    <div className="overlay-footer">
                      <button className="gcal-btn" onClick={startGame}>일정 정리 시작</button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Paused overlay ── */}
              {phase === "waiting" && (
                <div className="gcal-work-overlay">
                  <button className="gcal-work-btn" onClick={startGame}>업무 시작</button>
                </div>
              )}

              {phase === "paused" && (
                <div className="gcal-overlay">
                  <div className="gcal-overlay-card">
                    <div className="overlay-card-actions">
                      <button className="overlay-icon-btn small" aria-label="Delete">🗑</button>
                      <button className="overlay-icon-btn small" aria-label="More">⋮</button>
                      <button className="overlay-icon-btn" aria-label="Close">×</button>
                    </div>
                    <div className="overlay-event-grid">
                      <div className="overlay-color-dot" />
                      <div>
                        <div className="overlay-title">일시정지</div>
                        <div className="overlay-date">Thursday, April 16</div>
                      </div>
                      <div className="overlay-row-icon">☰</div>
                      <div className="overlay-row-main">게임 진행 중</div>
                      <div className="overlay-row-icon">▣</div>
                      <div className="overlay-row-main">Space 키를 눌러 계속하세요</div>
                      <div className="overlay-row-icon">▣</div>
                      <div className="overlay-row-main">Public</div>
                    </div>
                    <div className="overlay-footer">
                      <button className="gcal-btn" onClick={() => {
                        phaseRef.current = "playing";
                        setPhase("playing");
                        lastFrameAtRef.current = 0;
                        rafRef.current = requestAnimationFrame(loopRef.current);
                      }}>계속하기</button>
                    </div>
                  </div>
                </div>
              )}

              {phase === "cleared" && (
                <div className="gcal-overlay">
                  <div className="gcal-overlay-card">
                    <div className="overlay-card-actions">
                      <button className="overlay-icon-btn small" aria-label="Delete">🗑</button>
                      <button className="overlay-icon-btn small" aria-label="More">⋮</button>
                    </div>
                    <div className="overlay-event-grid">
                      <div className="overlay-color-dot" />
                      <div>
                        <div className="overlay-title">Stage {stage} Clear!</div>
                        <div className="overlay-date">Thursday, April 16</div>
                      </div>
                      <div className="overlay-row-icon">✓</div>
                      <div>
                        <div className="overlay-row-main">{STAGE_CLEAR_MESSAGE}</div>
                        <div className="overlay-row-sub">{NEXT_STAGE_READY_MESSAGE}</div>
                      </div>
                      <div className="overlay-row-icon">＋</div>
                      <div className="overlay-row-main">{STAGE_CLEAR_BONUS_LABEL} +{STAGE_CLEAR_SCORE.toLocaleString()}</div>
                    </div>
                    <div className="overlay-footer">
                      <button className="gcal-btn" onClick={() => {
                        const canvas = canvasRef.current;
                        const gs = stateRef.current;
                        if (!canvas || !gs) return;
                        const W = cw.current;
                        const H = ch.current;
                        const ctx = canvas.getContext("2d")!;
                        phaseRef.current = "playing";
                        setPhase("playing");
                        advanceStage(ctx, W, H, gs);
                        lastFrameAtRef.current = 0;
                        rafRef.current = requestAnimationFrame(loopRef.current);
                      }}>{NEXT_STAGE_BUTTON}</button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Done overlay ── */}
              {phase === "done" && (
                <div className="gcal-overlay">
                  <div className="gcal-overlay-card">
                    <div className="overlay-card-actions">
                      <button className="overlay-icon-btn small" aria-label="Delete">🗑</button>
                      <button className="overlay-icon-btn small" aria-label="More">⋮</button>
                      <button
                        className="overlay-icon-btn"
                        aria-label="Close"
                        onClick={() => {
                          phaseRef.current = "waiting";
                          setPhase("waiting");
                        }}
                      >
                        ×
                      </button>
                    </div>
                    <div className="overlay-event-grid">
                      <div className="overlay-color-dot" />
                      <div>
                        <div className="overlay-title">
                          업무 종료
                        </div>
                      </div>
                      <div className="overlay-row-icon">☰</div>
                      <div>
                        <div className="overlay-row-main">
                          제한 시간 동안 정리한 일정입니다.
                        </div>
                        <div className="overlay-score-line">
                          점수 {score.toLocaleString()} · 스테이지 {stage}
                        </div>
                        <div className="overlay-score-meta">
                          {savingRanking
                            ? "저장 중..."
                            : `최고 점수 ${rankingSummary?.myBest?.toLocaleString() ?? "-"} · 현재 순위 ${rankingSummary?.rank ? `#${rankingSummary.rank}` : "-"}`}
                        </div>
                      </div>
                      <div className="overlay-row-icon">▣</div>
                      <div className="overlay-row-main">정리한 일정 {totalHitCount}개</div>
                    </div>
                    <div className="overlay-footer">
                      <button className="gcal-btn outlined" onClick={() => {
                        cancelAnimationFrame(rafRef.current);
                        clearInterval(timerRef.current!);
                        navigate("/");
                      }}>메인으로</button>
                      <button className="gcal-btn outlined" onClick={() => setShowRanking(true)}>랭킹 보기</button>
                      <button className="gcal-btn" onClick={startGame}>다시 시작</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <aside className="gcal-side-apps" aria-hidden="true">
            <div className="side-apps-stack">
              <button type="button" className="side-app-icon" tabIndex={-1}>
                <svg width="22" height="22" viewBox="0 0 24 24" role="img">
                  <rect x="5" y="3" width="14" height="18" rx="2" fill="#fbbc04" />
                  <path d="M8 18h8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="12" cy="10" r="4" fill="#fff" />
                </svg>
              </button>
              <button type="button" className="side-app-icon" tabIndex={-1}>
                <svg width="22" height="22" viewBox="0 0 24 24" role="img">
                  <circle cx="12" cy="12" r="8" fill="none" stroke="#1a73e8" strokeWidth="3" />
                  <path d="M8 12l3 3 6-7" fill="none" stroke="#1a73e8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M17 6l2-2" stroke="#1a73e8" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </button>
              <button type="button" className="side-app-icon" tabIndex={-1}>
                <svg width="22" height="22" viewBox="0 0 24 24" role="img">
                  <circle cx="12" cy="8" r="4" fill="#1a73e8" />
                  <path d="M5.5 20c.6-4.1 3-6 6.5-6s5.9 1.9 6.5 6" fill="#1a73e8" />
                </svg>
              </button>
              <button type="button" className="side-app-icon" tabIndex={-1}>
                <svg width="22" height="22" viewBox="0 0 24 24" role="img">
                  <path d="M12 22s7-6.3 7-12A7 7 0 105 10c0 5.7 7 12 7 12z" fill="#34a853" />
                  <path d="M12 3a7 7 0 017 7c0 1.2-.3 2.4-.8 3.5L12 10z" fill="#4285f4" />
                  <path d="M5.8 13.5A7 7 0 0112 3v7z" fill="#ea4335" />
                  <circle cx="12" cy="10" r="2.6" fill="#fff" />
                </svg>
              </button>
              <div className="side-app-divider" />
              <button type="button" className="side-app-add" tabIndex={-1}>+</button>
            </div>
            <button type="button" className="side-app-collapse" tabIndex={-1}>›</button>
          </aside>
        </div>
      </div>
    </>
  );
};

export default CalendarBrickBreak;
