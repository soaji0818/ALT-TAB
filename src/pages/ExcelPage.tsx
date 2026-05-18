import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type KeyboardEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { RankingPanel } from "../components/RankingPanel";
import { submitRanking, type RankingSummary } from "../lib/rankings";

/* ─── Types ─── */
type Phase = "ready" | "waiting" | "playing" | "done";

type WordCell = {
  row: number;
  col: number;
  word: string;
  id: string;
  done?: boolean;
  failed?: boolean;
};

type WordCellWithIndex = WordCell & {
  idx: number;
};

type TableRow = {
  label: string;
  q1: string;
  q2: string;
  q3: string;
  q4: string;
  total: string;
};

/* ─── Constants ─── */
const COLS = ["", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;
const ROWS = 20;
const GAME_DURATION = 90;
const STAGE_TIME_BONUS = 15;
const WORDS_PER_ROUND = 18;
const FAILED_WORD_PENALTY_PER_CHAR = 5;
const FILE_BASENAME = "업무_입력_시트1";
const FILE_NAME = `${FILE_BASENAME}.xlsx`;

const WORD_POOL = [
  "Account",
  "Action",
  "Activation",
  "Alignment",
  "Analysis",
  "Approval",
  "Archive",
  "Asset",
  "Audit",
  "Automation",
  "Balance",
  "Briefing",
  "Campaign",
  "Capacity",
  "Checkpoint",
  "Client",
  "Closure",
  "Cohort",
  "Compliance",
  "Cost",
  "Criteria",
  "Dataset",
  "Deadline",
  "Delivery",
  "Demand",
  "Dependency",
  "Discovery",
  "Documentation",
  "Deploy",
  "Strategy",
  "Revenue",
  "Baseline",
  "Optimization",
  "KPI",
  "Report",
  "Utilization",
  "Pipeline",
  "Roadmap",
  "Budget",
  "Forecast",
  "Metrics",
  "Velocity",
  "Backlog",
  "Sprint",
  "Milestone",
  "Stakeholder",
  "Analytics",
  "Dashboard",
  "Workflow",
  "Integration",
  "Scalability",
  "Conversion",
  "Retention",
  "Engagement",
  "Performance",
  "Benchmark",
  "Threshold",
  "Allocation",
  "Efficiency",
  "Estimate",
  "Expense",
  "Experiment",
  "Feedback",
  "Formula",
  "Growth",
  "Handoff",
  "Impact",
  "Incident",
  "Insight",
  "Invoice",
  "Iteration",
  "Journey",
  "Latency",
  "Launch",
  "Margin",
  "Matrix",
  "Migration",
  "Objective",
  "Operation",
  "Output",
  "Overview",
  "Priority",
  "Process",
  "Productivity",
  "Projection",
  "Proposal",
  "Quality",
  "Quarter",
  "Release",
  "Request",
  "Requirement",
  "Review",
  "Risk",
  "Scenario",
  "Schedule",
  "Segment",
  "Service",
  "Snapshot",
  "Solution",
  "Status",
  "Summary",
  "Target",
  "Timeline",
  "Tracking",
  "Validation",
  "Variance",
  "Vendor",
  "Version",
  "Visibility",
];

const TABLE_DATA: TableRow[] = [
  { label: "Division", q1: "Q1", q2: "Q2", q3: "Q3", q4: "Q4", total: "Total" },
  { label: "Sales", q1: "1,240", q2: "1,580", q3: "1,890", q4: "2,100", total: "6,810" },
  { label: "Marketing", q1: "890", q2: "920", q3: "1,050", q4: "1,180", total: "4,040" },
  { label: "Engineering", q1: "2,100", q2: "2,350", q3: "2,480", q4: "2,700", total: "9,630" },
];

/* ─── CSS ─── */
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: 'Noto Sans KR', Calibri, sans-serif;
    background: #f3f3f3;
    overflow: hidden;
    user-select: none;
  }

  .xl-window {
    display: flex;
    flex-direction: column;
    height: 100vh;
    background: #fff;
  }

  .xl-titlebar {
    position: relative;
    z-index: 110;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #1d6f3e;
    color: #fff;
    padding: 6px 14px;
    font-size: 13px;
    font-weight: 500;
    flex-shrink: 0;
  }

  .xl-titlebar-left { display: flex; align-items: center; gap: 8px; }
  .xl-icon { font-size: 16px; }
  .xl-win-btns { display: flex; gap: 2px; }

  .xl-win-btn {
    width: 46px;
    height: 28px;
    border: none;
    cursor: pointer;
    font-size: 12px;
    color: #fff;
    background: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background .15s;
  }

  .xl-win-btn:hover { background: rgba(255,255,255,.2); }
  .xl-win-btn.close:hover { background: #c42b1c; }

  .xl-stats {
    display: flex;
    align-items: center;
    gap: 24px;
    padding: 4px 14px;
    background: #1d6f3e;
    border-top: 1px solid rgba(255,255,255,.15);
    flex-shrink: 0;
  }

  .xl-stat {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #fff;
  }

  .xl-stat-label { opacity: .75; }
  .xl-stat-val { color: #7dffa0; font-size: 13px; font-weight: 700; }
  .xl-stat-val.warn { color: #ffd04a; }
  .xl-stat-val.timer { color: #ff8a80; }

  .xl-ribbon {
    background: #f3f3f3;
    border-bottom: 1px solid #d0d0d0;
    flex-shrink: 0;
  }

  .xl-tabs {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #1d6f3e;
    padding: 0 8px;
    overflow-x: auto;
  }

  .xl-tabs-left {
    display: flex;
    align-items: center;
    flex: 0 1 auto;
    min-width: max-content;
  }

  .xl-tabs-stats {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 18px;
    color: #fff;
    min-width: max-content;
    padding-left: 16px;
    flex: 0 0 auto;
  }

  .xl-tab {
    padding: 6px 14px;
    font-size: 12px;
    font-weight: 500;
    color: rgba(255,255,255,.8);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    transition: all .15s;
  }

  .xl-tab.active {
    background: #fff;
    color: #1d6f3e;
    border-bottom-color: #fff;
    font-weight: 700;
  }

  .xl-tab:not(.active):hover {
    color: #fff;
    background: rgba(255,255,255,.15);
  }

  .xl-ribbon-body {
    display: flex;
    align-items: stretch;
    gap: 0;
    padding: 0;
    background: #fff;
    border-bottom: 1px solid #e0e0e0;
    min-height: 64px;
    overflow-x: auto;
    overflow-y: hidden;
  }

  .xl-rb-group {
    display: flex;
    flex-direction: column;
    border-right: 1px solid #e0e0e0;
    flex: 1 1 auto;
    min-width: max-content;
  }

  .xl-rb-group-main {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 5px 8px;
  }

  .xl-rb-stack {
    display: flex;
    flex-direction: column;
    flex: 1;
    justify-content: center;
    gap: 3px;
    padding: 5px 8px;
  }

  .xl-rb-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .xl-rb-group-label {
    font-size: 11px;
    color: #777;
    text-align: center;
    border-top: 1px solid #e8e8e8;
    padding: 2px 7px;
  }

  .xl-rb-select {
    font-size: 12px;
    height: 24px;
    border: 1px solid #ccc;
    background: #fff;
    padding: 0 2px;
    border-radius: 2px;
  }

  .xl-rb-mini {
    font-size: 12px;
    color: #333;
    padding: 2px 4px;
    cursor: pointer;
    border-radius: 2px;
    display: flex;
    align-items: center;
    gap: 3px;
    white-space: nowrap;
  }

  .xl-rb-mini:hover { background: #e8e8e8; }

  .xl-rb-mini-btn {
    font-size: 11px;
    color: #333;
    background: transparent;
    border: none;
    cursor: pointer;
    text-align: left;
    padding: 2px 4px;
    border-radius: 2px;
    white-space: nowrap;
    font-family: inherit;
  }

  .xl-rb-mini-btn:hover { background: #e8e8e8; }

  .xl-rb-tile {
    text-align: center;
    cursor: pointer;
  }

  .xl-rb-tile-icon {
    font-size: 22px;
    line-height: 1;
  }

  .xl-rb-tile-label {
    font-size: 11px;
    color: #555;
    margin-top: 2px;
    line-height: 1.2;
    white-space: pre-wrap;
  }

  .xl-rb-style-swatch {
    width: 34px;
    height: 34px;
    border-radius: 3px;
    font-size: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .xl-rb-btn {
    width: 30px;
    height: 26px;
    border: 1px solid transparent;
    background: transparent;
    border-radius: 3px;
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
    color: #333;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background .1s, border-color .1s;
  }

  .xl-rb-btn:hover {
    background: #e8e8e8;
    border-color: #bbb;
  }

  .xl-rb-sep {
    width: 1px;
    height: 22px;
    background: #d0d0d0;
    margin: 0 4px;
  }

  .xl-font-label { font-size: 12px; color: #444; }

  .xl-formulabar {
    display: flex;
    align-items: center;
    gap: 0;
    height: 36px;
    border-bottom: 1px solid #d0d0d0;
    background: #fff;
    flex-shrink: 0;
  }

  .xl-cellref {
    width: 72px;
    min-width: 72px;
    border-right: 1px solid #d0d0d0;
    padding: 0 8px;
    font-size: 14px;
    color: #333;
    display: flex;
    align-items: center;
    font-family: Calibri, sans-serif;
  }

  .xl-fx-icon {
    width: 30px;
    min-width: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    color: #555;
    border-right: 1px solid #d0d0d0;
    height: 100%;
    font-style: italic;
    font-weight: 600;
  }

  .xl-formulabar-input {
    flex: 1;
    border: none;
    outline: none;
    padding: 0 10px;
    font-size: 13px;
    font-family: Calibri, 'Noto Sans KR', sans-serif;
    color: #1d6f3e;
    background: transparent;
  }

  .xl-grid-wrap {
    flex: 1;
    overflow: auto;
    position: relative;
    background: #fff;
  }

  .xl-grid-wrap::-webkit-scrollbar { width: 12px; height: 12px; }
  .xl-grid-wrap::-webkit-scrollbar-track { background: #f1f1f1; }
  .xl-grid-wrap::-webkit-scrollbar-thumb { background: #c0c0c0; border-radius: 2px; }

  table.xl-table {
    border-collapse: collapse;
    table-layout: fixed;
    width: max-content;
    min-width: min(100%, 1380px);
  }

  table.xl-table th,
  table.xl-table td {
    border-right: 1px solid #d0d0d0;
    border-bottom: 1px solid #d0d0d0;
    font-size: 15px;
    font-family: Calibri, 'Noto Sans KR', sans-serif;
    white-space: nowrap;
    overflow: hidden;
  }

  .xl-col-header {
    background: #f3f3f3;
    text-align: center;
    color: #555;
    font-weight: 500;
    width: 124px;
    min-width: 124px;
    height: 24px;
    padding: 0;
    position: sticky;
    top: 0;
    z-index: 10;
    border-bottom: 2px solid #d0d0d0;
  }

  .xl-col-header:first-child {
    width: 44px;
    min-width: 44px;
  }

  .xl-row-header {
    background: #f3f3f3;
    text-align: center;
    color: #555;
    font-weight: 400;
    width: 44px;
    min-width: 44px;
    height: 34px;
    padding: 0 4px;
    position: sticky;
    left: 0;
    z-index: 5;
  }

  .xl-cell {
    padding: 3px 7px;
    height: 34px;
    vertical-align: middle;
    min-width: 124px;
    max-width: 124px;
    color: #000;
    position: relative;
  }

  .xl-cell.bold { font-weight: 700; }
  .xl-cell.right { text-align: right; }
  .xl-cell.active-col { background: #e9f5ed; }

  .xl-word-cell {
    color: #1d6f3e;
    cursor: default;
    position: relative;
    font-size: 16px;
    font-weight: 500;
  }

  .xl-word-cell.current {
    background: #fff2a8 !important;
    outline: 2px solid #d6a600;
    outline-offset: -2px;
    z-index: 2;
  }

  .xl-word-cell.current.error {
    background: #ffd6d6 !important;
    outline-color: #d32f2f;
  }

  .xl-word-cell.done {
    background: #c8f0d4 !important;
    color: #0b6b34;
    outline: 1px solid #1d6f3e;
    outline-offset: -1px;
  }

  .xl-word-cell.failed {
    background: #ffd6d6 !important;
    color: #9b1c1c;
    outline: 1px solid #d32f2f;
    outline-offset: -1px;
  }

  .word-typed { color: #1d6f3e; font-weight: 700; }
  .word-error { color: #d32f2f; background: #fde8e8; }
  .word-remaining { color: #1d6f3e; opacity: .45; }

  .xl-statusbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 3px 12px;
    background: #1d6f3e;
    color: rgba(255,255,255,.85);
    font-size: 11px;
    flex-shrink: 0;
  }

  .xl-statusbar-left { display: flex; gap: 12px; align-items: center; }
  .xl-statusbar-right { display: flex; gap: 16px; }

  .status-indicator {
    display: flex;
    align-items: center;
    gap: 4px;
    font-weight: 500;
  }

  .status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #7dffa0;
    animation: pulse 1.5s ease-in-out infinite;
  }

  @keyframes pulse {
    0%,100% { opacity: 1; }
    50% { opacity: .4; }
  }

  .xl-overlay {
    position: absolute;
    inset: 0;
    background: rgba(255,255,255,.42);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    z-index: 50;
    backdrop-filter: blur(1px);
  }

  .xl-wait-overlay {
    position: fixed;
    top: 40px;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255,255,255,.28);
    backdrop-filter: blur(2.5px);
  }

  .xl-wait-btn {
    min-width: 154px;
    height: 44px;
    border: 1px solid #107c41;
    border-radius: 6px;
    background: #107c41;
    color: #fff;
    font-family: inherit;
    font-size: 15px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 14px 34px rgba(16,124,65,.28);
    transition: background .15s, transform .1s, box-shadow .15s;
  }

  .xl-wait-btn:hover {
    background: #0c6b37;
    transform: translateY(-1px);
    box-shadow: 0 16px 38px rgba(16,124,65,.34);
  }

  .xl-ranking-popover {
    position: fixed;
    top: 46px;
    right: 18px;
    z-index: 120;
    width: min(360px, calc(100vw - 24px));
  }

  .xl-ranking-btn {
    height: 24px;
    border: 1px solid #d0d7de;
    border-radius: 3px;
    background: #fff;
    color: #107c41;
    font-family: inherit;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    padding: 0 8px;
  }

  .xl-ranking-btn:hover {
    border-color: #107c41;
    background: #f3fbf6;
  }

  .xl-ranking-summary {
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid #d7eadf;
    border-radius: 6px;
    background: #f7fcf9;
    color: #242424;
    font-size: 13px;
    line-height: 1.7;
  }

  .xl-overlay-box {
    background: #fff;
    border: 1px solid #d0d0d0;
    box-shadow: 0 8px 40px rgba(0,0,0,.12);
    border-radius: 4px;
    padding: 36px 48px;
    text-align: center;
    min-width: 340px;
  }

  .xl-overlay-icon { font-size: 48px; margin-bottom: 8px; }
  .xl-overlay-title { font-size: 22px; font-weight: 700; color: #1d6f3e; margin-bottom: 4px; }

  .xl-overlay-sub {
    font-size: 14px;
    color: #666;
    margin-bottom: 24px;
    line-height: 1.6;
  }

  .xl-overlay-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    margin-bottom: 24px;
  }

  .xl-overlay-stat {
    background: #f3f3f3;
    border-radius: 4px;
    padding: 12px 8px;
  }

  .xl-overlay-stat-val {
    font-size: 24px;
    font-weight: 900;
    color: #1d6f3e;
  }

  .xl-overlay-stat-label {
    font-size: 11px;
    color: #888;
    margin-top: 2px;
  }

  .xl-btn {
    background: #1d6f3e;
    color: #fff;
    border: none;
    border-radius: 3px;
    padding: 10px 28px;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    font-family: inherit;
    transition: background .15s, transform .1s;
    margin: 0 6px;
  }

  .xl-btn:hover {
    background: #155c32;
    transform: translateY(-1px);
  }

  .xl-btn.outline {
    background: transparent;
    color: #1d6f3e;
    border: 1.5px solid #1d6f3e;
  }

  .xl-btn.outline:hover {
    background: #f0faf3;
  }

  .xl-save-dialog {
    width: min(400px, calc(100vw - 24px));
    margin: 0 auto;
    background: #fff;
    border: 1px solid #c0c0c0;
    border-radius: 8px;
    box-shadow: 0 24px 60px rgba(0,0,0,.18);
    color: #242424;
    overflow: hidden;
    transform: translateY(-100px);
  }

  .xl-result-dialog {
    width: min(520px, calc(100vw - 24px));
  }

  .xl-save-dialog-inner {
    padding: 22px 22px 0;
    position: relative;
  }

  .xl-save-close {
    position: absolute;
    top: 9px;
    right: 10px;
    width: 22px;
    height: 22px;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .xl-save-close::before,
  .xl-save-close::after {
    content: "";
    position: absolute;
    left: 10px;
    top: 3px;
    width: 1.5px;
    height: 17px;
    background: #1f1f1f;
    border-radius: 2px;
  }

  .xl-save-close::before { transform: rotate(45deg); }
  .xl-save-close::after { transform: rotate(-45deg); }
  .xl-save-close:hover::before,
  .xl-save-close:hover::after { background: #107c41; }

  .xl-save-title {
    color: #107c41;
    font-size: 17px;
    font-weight: 800;
    line-height: 1.35;
    letter-spacing: 0;
    margin: 0 0 16px;
  }

  .xl-save-field {
    margin-bottom: 16px;
  }

  .xl-save-label {
    display: block;
    font-size: 12px;
    line-height: 1;
    color: #2d2d2d;
    margin-bottom: 8px;
  }

  .xl-filename-control {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    height: 30px;
    border: 2px solid #1d1d1d;
    border-radius: 5px;
    padding: 0 9px;
    font-size: 13px;
    background: #fbfbfb;
  }

  .xl-filename-text {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }

  .xl-filename-selected {
    background: #9fd0ff;
    color: #111;
    padding: 0 2px;
  }

  .xl-filename-ext {
    color: #242424;
    font-size: 12px;
    margin-left: 10px;
  }

  .xl-location-control {
    display: grid;
    grid-template-columns: 32px 1fr 16px;
    align-items: center;
    min-height: 46px;
    border: 1px solid #9d9d9d;
    border-radius: 5px;
    padding: 7px 9px;
    background: #fff;
  }

  .xl-folder-icon {
    width: 26px;
    height: 19px;
    border: 2px solid #424242;
    border-top: 0;
    position: relative;
    margin-left: 2px;
  }

  .xl-folder-icon::before {
    content: "";
    position: absolute;
    left: -2px;
    top: -7px;
    width: 15px;
    height: 8px;
    border: 2px solid #424242;
    border-bottom: 0;
    border-radius: 2px 2px 0 0;
    background: #fff;
  }

  .xl-folder-icon::after {
    content: "";
    position: absolute;
    left: 13px;
    right: -2px;
    top: -3px;
    height: 2px;
    background: #424242;
  }

  .xl-location-main {
    font-size: 13px;
    line-height: 1.2;
    color: #202020;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .xl-location-sub {
    margin-top: 3px;
    font-size: 12px;
    color: #2f2f2f;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .xl-location-arrow {
    font-size: 16px;
    color: #202020;
    line-height: 1;
  }

  .xl-guide-toggle {
    border: 0;
    background: transparent;
    color: #202020;
    font-family: inherit;
    font-size: 12px;
    cursor: pointer;
    padding: 0;
    margin: 2px 0 0;
  }

  .xl-guide-panel {
    margin-top: 16px;
    color: #202020;
    font-size: 12px;
    line-height: 1.55;
  }

  .xl-guide-title {
    font-weight: 500;
    margin-bottom: 4px;
  }

  .xl-guide-list {
    margin: 0;
    padding-left: 16px;
  }

  .xl-save-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 54px;
    border-top: 1px solid #dadada;
    padding: 0 22px;
    background: #fff;
  }

  .xl-more-options {
    border: 0;
    background: transparent;
    color: #107c41;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    padding: 8px 4px;
  }

  .xl-save-footer-spacer {
    flex: 1;
  }

  .xl-result-body {
    color: #202020;
    font-size: 14px;
    line-height: 1.45;
  }

  .xl-result-heading {
    font-size: 16px;
    font-weight: 500;
    margin-bottom: 22px;
  }

  .xl-result-section {
    margin-bottom: 22px;
  }

  .xl-result-label {
    font-size: 14px;
    font-weight: 500;
    margin-bottom: 4px;
  }

  .xl-result-lines {
    font-family: Consolas, 'Courier New', monospace;
    white-space: pre-line;
  }

  .xl-save-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .xl-dialog-btn {
    min-width: 74px;
    height: 28px;
    border: 1px solid #a6a6a6;
    border-radius: 5px;
    background: #fff;
    color: #242424;
    font-family: inherit;
    font-size: 12px;
    cursor: pointer;
    padding: 0 10px;
  }

  .xl-dialog-btn.primary {
    min-width: 74px;
    border-color: #107c41;
    background: #107c41;
    color: #fff;
  }

  .xl-dialog-btn:hover,
  .xl-more-options:hover {
    filter: brightness(.96);
  }

  @media (max-width: 640px) {
    .xl-save-dialog-inner {
      padding: 28px 18px 0;
    }

    .xl-save-title {
      font-size: 18px;
      margin-bottom: 20px;
    }

    .xl-save-footer {
      align-items: stretch;
      flex-direction: column;
      gap: 12px;
      padding: 14px 18px;
    }

    .xl-save-actions {
      justify-content: flex-end;
      flex-wrap: wrap;
    }
  }
`;

/* ─── Helpers ─── */
function colLetter(idx: number): string {
  return String.fromCharCode(65 + idx);
}

function generateWordCells(): WordCell[] {
  const used = new Set<string>();
  const cells: WordCell[] = [];

  const shuffled = [...WORD_POOL].sort(() => Math.random() - 0.5);
  let wi = 0;

  while (cells.length < WORDS_PER_ROUND && wi < shuffled.length) {
    const word = shuffled[wi++];

    let tries = 0;

    while (tries < 30) {
      const row = Math.floor(Math.random() * ROWS) + 1;
      const col = Math.floor(Math.random() * 9) + 1;
      const key = `${row}-${col}`;

      if (!used.has(key) && row > 4) {
        used.add(key);
        cells.push({ row, col, word, id: key });
        break;
      }

      tries++;
    }
  }

  return cells;
}

function randomIndexFrom(indexes: number[]): number {
  return indexes[Math.floor(Math.random() * indexes.length)] ?? 0;
}

/* ─── Main Component ─── */
export default function ExcelTypingGame() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("ready");
  const [wordCells, setWordCells] = useState<WordCell[]>(() => generateWordCells());
  const [current, setCurrent] = useState<number>(0);
  const [typed, setTyped] = useState<string>("");
  const [hasError, setHasError] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(GAME_DURATION);
  const [stage, setStage] = useState<number>(1);
  const [score, setScore] = useState<number>(0);
  const [accuracy, setAccuracy] = useState<number>(100);
  const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
  const [errorCount, setErrorCount] = useState<number>(0);
  const [completedWords, setCompletedWords] = useState<number>(0);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [showRanking, setShowRanking] = useState<boolean>(false);
  const [rankingSummary, setRankingSummary] = useState<RankingSummary | null>(null);
  const [savingRanking, setSavingRanking] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAt = useRef<number | null>(null);
  const savedRankingKey = useRef<string | null>(null);

  const currentCell = wordCells[current] ?? null;

  useEffect(() => {
    if (phase === "playing") {
      inputRef.current?.focus();
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== "playing") return;

    timerRef.current = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
          }
          setPhase("done");
          return 0;
        }

        return t - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, [phase]);

  const elapsedMinutes = startedAt.current
    ? Math.max((Date.now() - startedAt.current) / 60000, 0)
    : (GAME_DURATION - timeLeft) / 60;
  const wpm = elapsedMinutes > 0 ? Math.round(completedWords / elapsedMinutes) : 0;

  useEffect(() => {
    if (phase !== "done") return;

    const key = `${startedAt.current ?? "none"}-${score}-${completedWords}-${errorCount}`;
    if (savedRankingKey.current === key) return;
    savedRankingKey.current = key;

    const durationSec = startedAt.current
      ? Math.max(0, Math.round((Date.now() - startedAt.current) / 1000))
      : GAME_DURATION - timeLeft;

    const timeoutId = window.setTimeout(() => {
      setSavingRanking(true);

      void submitRanking({
        gameType: "excel",
        score,
        accuracy,
        durationSec,
        completedCount: completedWords,
        metadata: { wpm, errorCount, totalKeystrokes, stage },
      }).then(setRankingSummary).finally(() => setSavingRanking(false));
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [phase, score, accuracy, completedWords, errorCount, timeLeft, totalKeystrokes, wpm, stage]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (phase !== "playing") return;
      if (!currentCell) return;

      const target = currentCell.word;
      const normalizedTarget = target.toLowerCase();

      const finishCurrentWord = (isCorrect: boolean) => {
        const remainingIndexes = wordCells
          .map((cell, idx) => ({ cell, idx }))
          .filter(({ cell, idx }) => idx !== current && !cell.done)
          .map(({ idx }) => idx);

        if (isCorrect) {
          const newCompleted = completedWords + 1;
          const pts = Math.ceil(target.length * 10 * (accuracy / 100));

          setScore((s) => s + pts);
          setCompletedWords(newCompleted);
        } else {
          setScore((s) => Math.max(0, s - target.length * FAILED_WORD_PENALTY_PER_CHAR));
        }

        setWordCells((prev) =>
          prev.map((c, i) =>
            i === current ? { ...c, done: true, failed: !isCorrect } : c
          )
        );

        setTyped("");
        setHasError(false);

        if (remainingIndexes.length === 0) {
          const nextWordCells = generateWordCells();
          setWordCells(nextWordCells);
          setCurrent(randomIndexFrom(nextWordCells.map((_, idx) => idx)));
          setStage((value) => value + 1);
          setTimeLeft((value) => value + STAGE_TIME_BONUS);
        } else {
          setCurrent(randomIndexFrom(remainingIndexes));
        }
      };

      if (e.key === "Enter") {
        e.preventDefault();
        const isCorrect = typed.toLowerCase() === normalizedTarget;

        if (!isCorrect) {
          const ks = totalKeystrokes + 1;
          const err = errorCount + 1;

          setTotalKeystrokes(ks);
          setErrorCount(err);
          setAccuracy(Math.round(((ks - err) / ks) * 100));
        }

        finishCurrentWord(isCorrect);
        return;
      }

      if (e.key === "Backspace") {
        e.preventDefault();
        setTyped((t) => t.slice(0, -1));
        setHasError(false);
        return;
      }

      if (e.key.length !== 1) return;
      e.preventDefault();

      if (typed.toLowerCase() === normalizedTarget) {
        return;
      }

      const next = typed + e.key;
      const normalizedNext = next.toLowerCase();
      const ks = totalKeystrokes + 1;

      setTotalKeystrokes(ks);

      if (!normalizedTarget.startsWith(normalizedNext)) {
        setHasError(true);

        const err = errorCount + 1;

        setErrorCount(err);
        setAccuracy(Math.round(((ks - err) / ks) * 100));
        setTyped(next);
        return;
      }

      setHasError(false);
      setAccuracy(Math.round(((ks - errorCount) / ks) * 100));
      setTyped(next);
    },
    [
      phase,
      currentCell,
      typed,
      totalKeystrokes,
      errorCount,
      accuracy,
      completedWords,
      current,
      wordCells,
    ]
  );

  function startGame() {
    const nextWordCells = generateWordCells();

    setWordCells(nextWordCells);
    setCurrent(randomIndexFrom(nextWordCells.map((_, idx) => idx)));
    setTyped("");
    setHasError(false);
    setTimeLeft(GAME_DURATION);
    setStage(1);
    setScore(0);
    setAccuracy(100);
    setTotalKeystrokes(0);
    setErrorCount(0);
    setCompletedWords(0);
    setShowGuide(false);
    setRankingSummary(null);
    setSavingRanking(false);
    savedRankingKey.current = null;

    startedAt.current = Date.now();

    setPhase("playing");
  }

  function waitForWork() {
    setShowGuide(false);
    setPhase("waiting");
  }

  const wordMap: Record<number, Record<number, WordCellWithIndex>> = {};

  wordCells.forEach((wc, idx) => {
    if (!wordMap[wc.row]) {
      wordMap[wc.row] = {};
    }

    wordMap[wc.row][wc.col] = { ...wc, idx };
  });

  const timerClass = timeLeft <= 10 ? "timer" : timeLeft <= 20 ? "warn" : "";

  const currentCellRef = `${currentCell ? colLetter(currentCell.col) : "A"}${
    currentCell?.row ?? 1
  }`;

  return (
    <>
      <style>{css}</style>

      <div className="xl-window">
        <div className="xl-titlebar">
          <div className="xl-titlebar-left">
            <span className="xl-icon">📗</span>
            Excel - Typing Game
          </div>

          <div className="xl-win-btns">
            <button
              type="button"
              className="xl-ranking-btn"
              onClick={() => setShowRanking((value) => !value)}
            >
              랭킹
            </button>
            <button type="button" className="xl-win-btn">
              ─
            </button>
            <button type="button" className="xl-win-btn">
              □
            </button>
            <button
              type="button"
              className="xl-win-btn close"
              onClick={() => navigate("/")}
            >
              ✕
            </button>
          </div>
        </div>

        {showRanking && (
          <div className="xl-ranking-popover">
            <RankingPanel
              gameType="excel"
              currentScore={phase === "done" ? score : undefined}
              variant="excel"
              onClose={() => setShowRanking(false)}
            />
          </div>
        )}

        <div className="xl-ribbon">
          <div className="xl-tabs">
            <div className="xl-tabs-left">
              {["File", "Home", "Insert", "Page Layout", "Formulas", "Data", "Review", "View"].map(
                (t) => (
                  <div key={t} className={`xl-tab${t === "Home" ? " active" : ""}`}>
                    {t}
                  </div>
                )
              )}
            </div>

            <div className="xl-tabs-stats">
              <div className="xl-stat">
                <span className="xl-stat-label">WPM:</span>
                <span className="xl-stat-val">{wpm}</span>
              </div>

              <div className="xl-stat">
                <span className="xl-stat-label">정확도:</span>
                <span className="xl-stat-val">{accuracy}%</span>
              </div>

              <div className="xl-stat">
                <span className="xl-stat-label">Score:</span>
                <span className="xl-stat-val">{score}</span>
              </div>

              <div className="xl-stat">
                <span className="xl-stat-label">Stage:</span>
                <span className="xl-stat-val">{stage}</span>
              </div>

              <div className="xl-stat">
                <span className="xl-stat-label">⏱</span>
                <span className={`xl-stat-val ${timerClass}`}>
                  {String(Math.floor(timeLeft / 60)).padStart(2, "0")}:
                  {String(timeLeft % 60).padStart(2, "0")}
                </span>
              </div>
            </div>
          </div>

          <div className="xl-ribbon-body">
            <div className="xl-rb-group">
              <div className="xl-rb-group-main">
                <div className="xl-rb-tile">
                  <div style={{ fontSize: 28 }}>📋</div>
                  <div className="xl-rb-tile-label">붙여넣기</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  <span className="xl-rb-mini">✂ 잘라내기</span>
                  <span className="xl-rb-mini">⧉ 복사</span>
                  <span className="xl-rb-mini">🖌 서식 복사</span>
                </div>
              </div>
              <div className="xl-rb-group-label">클립보드</div>
            </div>

            <div className="xl-rb-group">
              <div className="xl-rb-stack">
                <div className="xl-rb-row">
                  <select className="xl-rb-select" style={{ minWidth: 96 }}>
                    <option>맑은 고딕</option>
                  </select>
                  <select className="xl-rb-select" style={{ width: 44 }}>
                    <option>10</option>
                  </select>
                  <button type="button" className="xl-rb-btn" style={{ fontWeight: 900, fontSize: 15 }}>
                    가
                  </button>
                  <button type="button" className="xl-rb-btn" style={{ fontSize: 13 }}>
                    가
                  </button>
                </div>
                <div className="xl-rb-row">
                  <button type="button" className="xl-rb-btn" style={{ fontWeight: 900 }}>
                    가
                  </button>
                  <button type="button" className="xl-rb-btn" style={{ fontStyle: "italic" }}>
                    가
                  </button>
                  <button type="button" className="xl-rb-btn" style={{ textDecoration: "underline" }}>
                    가
                  </button>
                  <div className="xl-rb-sep" />
                  <button type="button" className="xl-rb-btn">
                    ⊞
                  </button>
                  <button
                    type="button"
                    className="xl-rb-btn"
                    style={{ color: "#c00", textDecoration: "underline" }}
                  >
                    가
                  </button>
                  <button type="button" className="xl-rb-btn" style={{ color: "#1d6f3e" }}>
                    가
                  </button>
                </div>
              </div>
              <div className="xl-rb-group-label">글꼴</div>
            </div>

            <div className="xl-rb-group">
              <div className="xl-rb-stack">
                <div className="xl-rb-row">
                  <button type="button" className="xl-rb-btn">
                    ≡
                  </button>
                  <button type="button" className="xl-rb-btn">
                    ☰
                  </button>
                  <button type="button" className="xl-rb-btn">
                    ↗
                  </button>
                  <div className="xl-rb-sep" />
                  <button type="button" className="xl-rb-btn">
                    ↩
                  </button>
                  <button type="button" className="xl-rb-btn">
                    ↪
                  </button>
                </div>
                <div className="xl-rb-row">
                  <button type="button" className="xl-rb-btn">
                    ⬅
                  </button>
                  <button type="button" className="xl-rb-btn">
                    ↔
                  </button>
                  <button type="button" className="xl-rb-btn">
                    ➡
                  </button>
                  <div className="xl-rb-sep" />
                  <button type="button" className="xl-rb-btn" style={{ fontSize: 11, width: "auto", padding: "0 8px" }}>
                    ↵ 자동 줄 바꿈
                  </button>
                  <button type="button" className="xl-rb-btn" style={{ fontSize: 11, width: "auto", padding: "0 8px" }}>
                    ⊞ 병합하고 가운데
                  </button>
                </div>
              </div>
              <div className="xl-rb-group-label">맞춤</div>
            </div>

            <div className="xl-rb-group">
              <div className="xl-rb-stack">
                <select className="xl-rb-select" style={{ width: "100%" }}>
                  <option>날짜</option>
                  <option>일반</option>
                  <option>숫자</option>
                </select>
                <div className="xl-rb-row">
                  <button type="button" className="xl-rb-btn">
                    %
                  </button>
                  <button type="button" className="xl-rb-btn">
                    ,
                  </button>
                  <button type="button" className="xl-rb-btn" style={{ fontSize: 11 }}>
                    .0
                  </button>
                  <button type="button" className="xl-rb-btn" style={{ fontSize: 11 }}>
                    00
                  </button>
                </div>
              </div>
              <div className="xl-rb-group-label">표시 형식</div>
            </div>

            <div className="xl-rb-group">
              <div className="xl-rb-group-main" style={{ gap: 6, justifyContent: "center" }}>
                {[
                  ["조건부 서식", "#fff9c4", "#f9a825"],
                  ["표 서식", "#e8f5e9", "#4caf50"],
                  ["셀 스타일", "#e3f2fd", "#1565c0"],
                ].map(([label, bg, border]) => (
                  <div key={label} className="xl-rb-tile">
                    <div
                      className="xl-rb-style-swatch"
                      style={{ background: bg, border: `1px solid ${border}` }}
                    >
                      {label[0]}
                    </div>
                    <div className="xl-rb-tile-label">{label.replace(" ", "\n")}</div>
                  </div>
                ))}
              </div>
              <div className="xl-rb-group-label">스타일</div>
            </div>

            <div className="xl-rb-group">
              <div className="xl-rb-group-main" style={{ gap: 8, justifyContent: "center" }}>
                {[
                  ["➕", "삽입"],
                  ["🗑", "삭제"],
                  ["⚙", "서식"],
                ].map(([icon, label]) => (
                  <div key={label} className="xl-rb-tile">
                    <div className="xl-rb-tile-icon">{icon}</div>
                    <div className="xl-rb-tile-label">{label}</div>
                  </div>
                ))}
              </div>
              <div className="xl-rb-group-label">셀</div>
            </div>

            <div className="xl-rb-group">
              <div className="xl-rb-stack" style={{ gap: 2, justifyContent: "center" }}>
                <button type="button" className="xl-rb-mini-btn">
                  Σ 자동 합계
                </button>
                <button type="button" className="xl-rb-mini-btn">
                  ↓ 채우기
                </button>
                <button type="button" className="xl-rb-mini-btn">
                  🔽 정렬 및 필터
                </button>
              </div>
              <div className="xl-rb-group-label">편집</div>
            </div>

            <div className="xl-rb-group">
              <div className="xl-rb-group-main">
                <button type="button" className="xl-rb-btn" style={{ fontWeight: 900 }}>
                  B
                </button>
                <button type="button" className="xl-rb-btn" style={{ fontStyle: "italic" }}>
                  I
                </button>
                <button
                  type="button"
                  className="xl-rb-btn"
                  style={{ textDecoration: "underline" }}
                >
                  U
                </button>
                <div className="xl-rb-sep" />
                <button type="button" className="xl-rb-btn">
                  ≡
                </button>
                <button type="button" className="xl-rb-btn">
                  ☰
                </button>
                <div className="xl-rb-sep" />
                <span className="xl-font-label">Font: Calibri</span>
              </div>
              <div className="xl-rb-group-label">기존 도구</div>
            </div>
          </div>
        </div>

        <div className="xl-formulabar">
          <div className="xl-cellref">{currentCellRef}</div>
          <div className="xl-fx-icon">fx</div>
          <input
            ref={inputRef}
            className="xl-formulabar-input"
            onKeyDown={handleKeyDown}
            onChange={() => {}}
            value={phase === "playing" ? typed : ""}
            placeholder="선택한 셀의 값을 입력하세요 . . ."
            readOnly={phase !== "playing"}
          />
        </div>

        <div
          className="xl-grid-wrap"
          style={{ position: "relative" }}
          onClick={() => {
            if (phase === "playing") {
              inputRef.current?.focus();
            }
          }}
        >
          <table className="xl-table">
            <thead>
              <tr>
                {COLS.map((c, ci) => (
                  <th key={ci} className="xl-col-header">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {Array.from({ length: ROWS }, (_, ri) => {
                const rowNum = ri + 1;
                const tableRow = TABLE_DATA[ri];

                return (
                  <tr key={rowNum}>
                    <td className="xl-row-header">{rowNum}</td>

                    {Array.from({ length: COLS.length - 1 }, (_, ci) => {
                      const wc = wordMap[rowNum]?.[ci];

                      if (tableRow) {
                        const vals = [
                          tableRow.label,
                          tableRow.q1,
                          tableRow.q2,
                          tableRow.q3,
                          tableRow.q4,
                          tableRow.total,
                        ];

                        if (ci < 6) {
                          const isBold = rowNum === 1 || ci === 0;
                          const isRight = ci > 0 && rowNum > 1;

                          return (
                            <td
                              key={ci}
                              className={`xl-cell${isBold ? " bold" : ""}${
                                isRight ? " right" : ""
                              }`}
                            >
                              {vals[ci]}
                            </td>
                          );
                        }
                      }

                      if (wc) {
                        const isCurrent = wc.idx === current && phase === "playing";
                        const isDone = wc.done;
                        const isFailed = wc.failed;

                        let content: React.ReactNode;

                        if (isCurrent && !isDone) {
                          const word = wc.word;
                          const t = typed;
                          const remaining = word.slice(t.length);

                          content = (
                            <span>
                              <span className={hasError ? "word-error" : "word-typed"}>
                                {t}
                              </span>
                              <span className="word-remaining">{remaining}</span>
                            </span>
                          );
                        } else {
                          content = wc.word;
                        }

                        return (
                          <td
                            key={ci}
                            className={`xl-cell xl-word-cell${
                              isCurrent ? " current" : ""
                            }${isCurrent && hasError ? " error" : ""}${
                              isDone ? " done" : ""
                            }${isFailed ? " failed" : ""
                            }`}
                          >
                            {content}
                          </td>
                        );
                      }

                      return <td key={ci} className="xl-cell" />;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>

          {phase === "ready" && (
            <div className="xl-overlay">
              <div className="xl-save-dialog" role="dialog" aria-modal="true">
                <div className="xl-save-dialog-inner">
                  <button
                    type="button"
                    className="xl-save-close"
                    aria-label="닫기"
                    onClick={waitForWork}
                  />

                  <h2 className="xl-save-title">
                    입력 작업을 시작하세요.
                  </h2>

                  <div className="xl-save-field">
                    <span className="xl-save-label">
                      파일 이름
                    </span>
                    <div className="xl-filename-control">
                      <span className="xl-filename-text">
                        <span className="xl-filename-selected">{FILE_BASENAME}</span>
                      </span>
                      <span className="xl-filename-ext">.xlsx</span>
                    </div>
                  </div>

                  <div className="xl-save-field">
                    <span className="xl-save-label">위치 선택</span>
                    <div className="xl-location-control">
                      <span className="xl-folder-icon" aria-hidden="true" />
                      <span>
                        <div className="xl-location-main">
                          OneDrive - 한국공학대학교
                        </div>
                        <div className="xl-location-sub">
                          OneDrive - 한국공학대학교
                        </div>
                      </span>
                      <span className="xl-location-arrow" aria-hidden="true">
                        ˅
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="xl-guide-toggle"
                    onClick={() => setShowGuide((value) => !value)}
                  >
                    {showGuide ? "입력 안내 접기 ▲" : "입력 안내 보기"}
                  </button>

                  {showGuide && (
                    <div className="xl-guide-panel">
                      <div className="xl-guide-title">입력 안내</div>
                      <ul className="xl-guide-list">
                        <li>제한 시간 동안 빈 셀에 값을 입력하세요.</li>
                        <li>값을 입력하고 Enter로 제출하세요.</li>
                        <li>종료 후 결과 화면을 확인하세요.</li>
                        <li>F11을 누르면 업무 몰입도가 상승합니다.</li>
                      </ul>
                    </div>
                  )}
                </div>

                <div className="xl-save-footer">
                  <span className="xl-save-footer-spacer" aria-hidden="true" />

                  <div className="xl-save-actions">
                    <button
                      type="button"
                      className="xl-dialog-btn primary"
                      onClick={startGame}
                    >
                      작업 시작(S)
                    </button>
                    <button
                      type="button"
                      className="xl-dialog-btn"
                      onClick={waitForWork}
                    >
                      나중에  (N)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {phase === "done" && (
            <div className="xl-overlay">
              <div className="xl-save-dialog xl-result-dialog" role="dialog" aria-modal="true">
                <div className="xl-save-dialog-inner">
                  <button
                    type="button"
                    className="xl-save-close"
                    aria-label="닫기"
                    onClick={() => setPhase("waiting")}
                  />

                  <div className="xl-result-body">
                    <div className="xl-result-heading">입력 작업이 완료되었습니다</div>

                    <div className="xl-result-section">
                      <div className="xl-result-label">파일 이름</div>
                      <div>{FILE_NAME}</div>
                    </div>

                    <div className="xl-result-section">
                      <div className="xl-result-label">처리 결과</div>
                      <div className="xl-result-lines">
                        {`점수: ${score}
스테이지: ${stage}
정확도: ${accuracy}%
완료 개수: ${completedWords}
오류 수: ${errorCount}`}
                      </div>
                    </div>
                    <div className="xl-ranking-summary">
                      <strong>랭킹</strong>
                      <br />
                      {savingRanking ? (
                        <>저장 중...</>
                      ) : (
                        <>
                          최고 점수: {rankingSummary?.myBest?.toLocaleString() ?? "-"}
                          <br />
                          현재 순위: {rankingSummary?.rank ? `#${rankingSummary.rank}` : "-"}
                          {rankingSummary?.total ? ` / ${rankingSummary.total.toLocaleString()}` : ""}
                          {rankingSummary?.error && (
                            <>
                              <br />
                              {rankingSummary.error}
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="xl-save-footer">
                  <span className="xl-save-footer-spacer" aria-hidden="true" />

                  <div className="xl-save-actions">
                    <button type="button" className="xl-dialog-btn primary" onClick={startGame}>
                      다시 시작
                    </button>
                    <button
                      type="button"
                      className="xl-dialog-btn"
                      onClick={() => setShowRanking(true)}
                    >
                      랭킹 보기
                    </button>
                    <button
                      type="button"
                      className="xl-dialog-btn"
                      onClick={() => setPhase("waiting")}
                    >
                      닫기
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="xl-statusbar">
          <div className="xl-statusbar-left">
            <div className="status-indicator">
              {phase === "playing" ? (
                <>
                  <div className="status-dot" />
                  게임 진행 중
                </>
              ) : phase === "done" ? (
                <>✅ 완료</>
              ) : phase === "waiting" ? (
                <>작업 대기 중</>
              ) : (
                <>준비</>
              )}
            </div>

            {phase === "playing" && <span>• 완료: {completedWords}개</span>}
          </div>

          <div className="xl-statusbar-right">
            <span>합계</span>
            <span>평균</span>
            <span>개수: {completedWords}</span>
          </div>
        </div>

        {phase === "waiting" && (
          <div className="xl-wait-overlay">
            <button type="button" className="xl-wait-btn" onClick={startGame}>
              업무 시작
            </button>
          </div>
        )}
      </div>
    </>
  );
}
