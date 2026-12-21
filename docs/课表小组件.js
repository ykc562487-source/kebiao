// ============================================================
// 课表 · 桌面小组件（Scriptable 脚本）
//
// 安装步骤：
//   1. App Store 搜索安装免费应用「Scriptable」
//   2. 打开 Scriptable → 右上角「+」新建脚本 → 粘贴本文件全部内容 → 命名「课表小组件」→ 完成
//   3. 回到 iPhone 桌面 → 长按空白处 → 左上角「+」→ 搜索 Scriptable
//      → 选择「中」或「小」尺寸 → 「添加小组件」→ 长按小组件 →「编辑小组件」
//      → Script 选择「课表小组件」→ 完成
//
// 数据源（与网站同步）：https://ykc562487-source.github.io/kebiao/schedule.json
// 修改课程：改网站上的 schedule.json（或告诉开发者），小组件自动跟随更新。
// ============================================================

const DATA_URL = "https://ykc562487-source.github.io/kebiao/schedule.json";
const SITE_URL = "https://ykc562487-source.github.io/kebiao/";
const DAY_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

// 内置兜底数据（与 schedule.json 一致，网络失败时使用）
const FALLBACK = {
  "semesterStart": "2026-09-07",
  "totalWeeks": 20,
  "periods": [
    { "start": "08:00", "end": "08:45" },
    { "start": "08:50", "end": "09:35" },
    { "start": "10:00", "end": "10:45" },
    { "start": "10:50", "end": "11:35" },
    { "start": "13:30", "end": "14:15" },
    { "start": "14:20", "end": "15:05" },
    { "start": "15:30", "end": "16:15" },
    { "start": "16:20", "end": "17:05" },
    { "start": "18:30", "end": "19:15" },
    { "start": "19:20", "end": "20:05" }
  ],
  "courses": [
    { "name": "微机基础C语言", "location": "机房", "day": 1, "startPeriod": 7, "endPeriod": 7, "weekStart": 1, "weekEnd": 20, "parity": "all" },
    { "name": "微机基础C语言", "location": "机房", "day": 2, "startPeriod": 7, "endPeriod": 7, "weekStart": 1, "weekEnd": 20, "parity": "all" },
    { "name": "高数", "location": "", "day": 4, "startPeriod": 7, "endPeriod": 7, "weekStart": 1, "weekEnd": 20, "parity": "all" },
    { "name": "微机基础C语言", "location": "机房", "day": 5, "startPeriod": 7, "endPeriod": 7, "weekStart": 1, "weekEnd": 20, "parity": "all" },
    { "name": "高等数学（补课）", "location": "四教B208", "day": 1, "startPeriod": 9, "endPeriod": 10, "weekStart": 16, "weekEnd": 16, "parity": "all" },
    { "name": "微机C语言·上机练习", "location": "机房一", "day": 2, "startPeriod": 1, "endPeriod": 4, "weekStart": 16, "weekEnd": 16, "parity": "all" },
    { "name": "微机C语言·上机练习", "location": "机房一", "day": 3, "startPeriod": 1, "endPeriod": 6, "weekStart": 16, "weekEnd": 16, "parity": "all" },
    { "name": "C语言习题讲解与答疑", "location": "二东302", "day": 2, "startPeriod": 5, "endPeriod": 6, "weekStart": 16, "weekEnd": 16, "parity": "all" }
  ]
};

// ---------------- 工具函数 ----------------
function hm(t) {
  const p = String(t).split(":");
  return Number(p[0]) * 60 + Number(p[1]);
}

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function currentWeek(startStr, total) {
  if (!startStr) return 1;
  const parts = String(startStr).split("-");
  const base = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const diff = Math.round((todayStart() - base) / 86400000);
  const w = Math.floor(diff / 7) + 1;
  return Math.max(1, Math.min(w, total || 20));
}

function matchesWeek(c, week) {
  if (week < c.weekStart || week > c.weekEnd) return false;
  if (c.parity === "odd") return week % 2 === 1;
  if (c.parity === "even") return week % 2 === 0;
  return true;
}

function periodStart(c) {
  const p = data.periods[c.startPeriod - 1];
  return p ? p.start : "";
}

function periodEnd(c) {
  const p = data.periods[c.endPeriod - 1];
  return p ? p.end : "";
}

// ---------------- 加载数据 ----------------
let data = FALLBACK;
try {
  const req = new Request(DATA_URL);
  const j = await req.loadJSON();
  if (j && Array.isArray(j.courses) && Array.isArray(j.periods)) data = j;
} catch (e) {}

// ---------------- 计算 ----------------
const week = currentWeek(data.semesterStart, data.totalWeeks);
const now = new Date();
const dow = now.getDay() || 7; // 1=周一 … 7=周日
const nowMin = now.getHours() * 60 + now.getMinutes();
const dateText = DAY_NAMES[dow - 1] + " " + (now.getMonth() + 1) + "/" + now.getDate();

const todays = data.courses
  .filter(function (c) { return c.day === dow && matchesWeek(c, week); })
  .sort(function (a, b) { return a.startPeriod - b.startPeriod; });

// ---------------- 渲染 ----------------
const family = (typeof config !== "undefined" && config.widgetFamily) || "medium";

const w = new ListWidget();
w.backgroundColor = new Color("#1c2230");
w.url = SITE_URL;
w.setPadding(14, 14, 12, 12);

const head = w.addText("📚 第" + week + "周 · " + dateText);
head.font = Font.boldSystemFont(family === "small" ? 13 : 16);
head.textColor = new Color("#ffffff");
head.minimumScaleFactor = 0.7;

const dimColor = new Color("#9aa3b5");
const brightColor = new Color("#ffffff");
const nowColor = new Color("#ff6b81");

if (family === "small") {
  // 小尺寸：只显示「正在上 / 下一节」
  w.addSpacer();
  const nowCourse = todays.find(function (c) { return hm(periodStart(c)) <= nowMin && nowMin < hm(periodEnd(c)); });
  const nextCourse = todays.find(function (c) { return hm(periodStart(c)) > nowMin; });
  const target = nowCourse || nextCourse;
  if (!target) {
    const t = w.addText(todays.length ? "今日课程已结束" : "今天没课 🎉");
    t.font = Font.mediumSystemFont(14);
    t.textColor = dimColor;
    t.centerAlignText();
  } else {
    const tag = w.addText(nowCourse ? "正在上" : "下一节");
    tag.font = Font.boldSystemFont(12);
    tag.textColor = nowCourse ? nowColor : new Color("#6b85ff");
    const name = w.addText(target.name);
    name.font = Font.boldSystemFont(15);
    name.textColor = brightColor;
    name.minimumScaleFactor = 0.6;
    const info = w.addText(periodStart(target) + "-" + periodEnd(target) + (target.location ? " · " + target.location : ""));
    info.font = Font.systemFont(11);
    info.textColor = dimColor;
  }
  w.addSpacer();
} else {
  // 中 / 大尺寸：列出今天的全部课程
  if (todays.length === 0) {
    w.addSpacer();
    const t = w.addText("今天没课 🎉");
    t.font = Font.mediumSystemFont(15);
    t.textColor = dimColor;
    t.centerAlignText();
    w.addSpacer();
  } else {
    todays.slice(0, 6).forEach(function (c) {
      const s = hm(periodStart(c));
      const e = hm(periodEnd(c));
      const isNow = s <= nowMin && nowMin < e;
      const isPast = nowMin >= e;
      const row = w.addStack();
      row.layoutHorizontally();
      row.centerAlignContent();
      row.spacing = 8;
      const timeT = row.addText(periodStart(c) + "-" + periodEnd(c));
      timeT.font = Font.mediumSystemFont(10);
      timeT.textColor = isNow ? nowColor : dimColor;
      const nameT = row.addText(c.name + (c.location ? " @" + c.location : ""));
      nameT.font = isNow ? Font.boldSystemFont(13) : Font.systemFont(13);
      nameT.textColor = isPast ? dimColor : (isNow ? nowColor : brightColor);
      nameT.minimumScaleFactor = 0.65;
      row.addSpacer();
    });
  }
}

Script.setWidget(w);
Script.complete();
