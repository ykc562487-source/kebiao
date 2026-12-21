/* ============================================================
 * store.js — 数据层：默认数据、localStorage 持久化、CRUD、导入导出
 * ============================================================ */
window.TT = window.TT || {};

TT.store = (function () {
  const STORAGE_KEY = "timetable-data-v1";

  const COLORS = [
    "#4f6ef7", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6",
    "#06b6d4", "#ec4899", "#84cc16", "#f97316", "#64748b",
  ];

  /* 学校课表节次时间（10 节，最晚 20:05 结束） */
  const DEFAULT_PERIODS = [
    { start: "08:00", end: "08:45" },
    { start: "08:50", end: "09:35" },
    { start: "10:00", end: "10:45" },
    { start: "10:50", end: "11:35" },
    { start: "13:30", end: "14:15" },
    { start: "14:20", end: "15:05" },
    { start: "15:30", end: "16:15" },
    { start: "16:20", end: "17:05" },
    { start: "18:30", end: "19:15" },
    { start: "19:20", end: "20:05" },
  ];

  /* 旧版默认节次（用于自动迁移旧数据） */
  const OLD_DEFAULT_PERIODS = [
    { start: "08:00", end: "08:45" },
    { start: "08:55", end: "09:40" },
    { start: "10:00", end: "10:45" },
    { start: "10:55", end: "11:40" },
    { start: "14:00", end: "14:45" },
    { start: "14:55", end: "15:40" },
    { start: "16:00", end: "16:45" },
    { start: "16:55", end: "17:40" },
    { start: "19:00", end: "19:45" },
    { start: "19:55", end: "20:40" },
    { start: "20:50", end: "21:35" },
    { start: "21:45", end: "22:30" },
  ];

  /* 上一版默认节次（13 节，20:05 之后还有课的版本） */
  const OLD_DEFAULT_PERIODS_13 = [
    { start: "08:00", end: "08:45" },
    { start: "08:50", end: "09:35" },
    { start: "10:00", end: "10:45" },
    { start: "10:50", end: "11:35" },
    { start: "13:30", end: "14:15" },
    { start: "14:20", end: "15:05" },
    { start: "15:30", end: "16:15" },
    { start: "16:20", end: "17:05" },
    { start: "18:30", end: "19:15" },
    { start: "19:20", end: "20:05" },
    { start: "20:30", end: "21:20" },
    { start: "21:25", end: "21:30" },
    { start: "21:35", end: "22:20" },
  ];

  function defaultPeriods() {
    return DEFAULT_PERIODS.map(function (p) { return { start: p.start, end: p.end }; });
  }

  function periodsEqual(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i].start !== b[i].start || a[i].end !== b[i].end) return false;
    }
    return true;
  }

  function defaultState() {
    return {
      version: 1,
      settings: {
        semesterStart: "",   // 第一周周一，YYYY-MM-DD，空则手动计周
        totalWeeks: 20,
        showWeekends: true,
        theme: "auto",
        periods: defaultPeriods(),
      },
      courses: [],
    };
  }

  let state = defaultState();

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- 持久化 ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) { state = defaultState(); return; }
      const parsed = JSON.parse(raw);
      state = normalize(parsed);
    } catch (e) {
      console.warn("读取本地数据失败，使用默认数据", e);
      state = defaultState();
    }
  }

  function normalize(parsed) {
    const base = defaultState();
    if (!parsed || typeof parsed !== "object") return base;
    const s = parsed.settings || {};
    let periods = Array.isArray(s.periods) && s.periods.length
      ? s.periods
          .filter(function (p) { return p && isValidTime(p.start) && isValidTime(p.end) && toMin(p.end) > toMin(p.start); })
          .map(function (p) { return { start: p.start, end: p.end }; })
      : [];
    // 迁移：仍在使用旧版默认节次的数据 → 自动换成最新默认节次
    if (!periods.length || periodsEqual(periods, OLD_DEFAULT_PERIODS) || periodsEqual(periods, OLD_DEFAULT_PERIODS_13)) {
      periods = defaultPeriods();
    }
    base.settings = {
      semesterStart: typeof s.semesterStart === "string" ? s.semesterStart : "",
      totalWeeks: clampInt(s.totalWeeks, 1, 40, 20),
      showWeekends: s.showWeekends !== false,
      theme: ["auto", "light", "dark"].indexOf(s.theme) >= 0 ? s.theme : "auto",
      periods: periods,
    };
    base.courses = Array.isArray(parsed.courses)
      ? parsed.courses.filter(isValidCourse).map(cleanCourse)
      : [];
    return base;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error("保存数据失败", e);
    }
  }

  function reset() {
    state = defaultState();
    save();
  }

  /* ---------- 课程 CRUD ---------- */
  function addCourse(course) {
    const c = cleanCourse(course);
    c.id = uid();
    state.courses.push(c);
    save();
    return c;
  }

  function updateCourse(id, patch) {
    const idx = state.courses.findIndex(function (c) { return c.id === id; });
    if (idx < 0) return null;
    state.courses[idx] = cleanCourse(Object.assign({}, state.courses[idx], patch, { id: id }));
    save();
    return state.courses[idx];
  }

  function removeCourse(id) {
    state.courses = state.courses.filter(function (c) { return c.id !== id; });
    save();
  }

  /* ---------- 设置 ---------- */
  function updateSettings(patch) {
    state.settings = Object.assign({}, state.settings, patch);
    save();
  }

  function addPeriod() {
    const ps = state.settings.periods;
    const last = ps.length ? ps[ps.length - 1] : { start: "08:00", end: "08:45" };
    let start = toMin(last.end) + 10;
    const next = { start: toHM(start), end: toHM(start + 45) };
    ps.push(next);
    save();
    return next;
  }

  function removePeriod(index) {
    state.settings.periods.splice(index, 1);
    save();
  }

  function updatePeriod(index, patch) {
    const p = state.settings.periods[index];
    if (!p) return;
    Object.assign(p, patch);
    save();
  }

  function resetPeriodsToDefault() {
    state.settings.periods = defaultPeriods();
    save();
  }

  /* ---------- 导入导出 ---------- */
  function exportData() {
    return JSON.stringify(state, null, 2);
  }

  function importData(json) {
    let parsed;
    try {
      parsed = JSON.parse(json);
    } catch (e) {
      return { ok: false, error: "JSON 格式无效，无法解析。" };
    }
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.courses)) {
      return { ok: false, error: "文件内容不是有效的课表备份（缺少 courses 数组）。" };
    }
    const normalized = normalize(parsed);
    state = normalized;
    save();
    return { ok: true, count: state.courses.length };
  }

  /* ---------- 校验/清洗 ---------- */
  function isValidCourse(c) {
    return !!c && typeof c.name === "string" && c.name.trim() !== "" &&
      typeof c.day === "number" && c.day >= 1 && c.day <= 7;
  }

  function cleanCourse(c) {
    const maxP = state.settings.periods.length || 1;
    const s = clampInt(c.startPeriod, 1, maxP, 1);
    const e = clampInt(c.endPeriod, s, maxP, s);
    const ws = clampInt(c.weekStart, 1, state.settings.totalWeeks, 1);
    const we = clampInt(c.weekEnd, ws, state.settings.totalWeeks, state.settings.totalWeeks);
    return {
      id: String(c.id || ""),
      name: String(c.name || "").trim().slice(0, 40),
      teacher: String(c.teacher || "").trim().slice(0, 30),
      location: String(c.location || "").trim().slice(0, 40),
      day: clampInt(c.day, 1, 7, 1),
      startPeriod: s,
      endPeriod: e,
      weekStart: ws,
      weekEnd: we,
      parity: ["all", "odd", "even"].indexOf(c.parity) >= 0 ? c.parity : "all",
      color: COLORS.indexOf(c.color) >= 0 ? c.color : COLORS[0],
    };
  }

  function clampInt(v, min, max, fallback) {
    v = parseInt(v, 10);
    if (isNaN(v)) return fallback;
    return Math.max(min, Math.min(max, v));
  }

  /* ---------- 工具函数（时间/周次） ---------- */
  function isValidTime(t) { return typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t); }

  function toMin(t) {
    if (!isValidTime(t)) return 0;
    const parts = t.split(":");
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  function toHM(min) {
    min = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
    const h = Math.floor(min / 60), m = min % 60;
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }

  function parseDate(str) {
    if (!str || typeof str !== "string") return null;
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
    return isNaN(d.getTime()) ? null : d;
  }

  function todayStart() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** 根据学期第一周周一计算当前处于第几周（1 起） */
  function autoWeek() {
    const start = parseDate(state.settings.semesterStart);
    if (!start) return 1;
    const diff = Math.floor((todayStart().getTime() - start.getTime()) / 86400000);
    const week = Math.floor(diff / 7) + 1;
    return clampInt(week, 1, state.settings.totalWeeks, 1);
  }

  /** 第 week 周的 7 天日期数组 */
  function weekDates(week) {
    const start = parseDate(state.settings.semesterStart);
    const base = start || new Date(todayStart().getTime() - (todayStart().getDay() === 0 ? 6 : todayStart().getDay() - 1) * 86400000);
    const monday = new Date(base.getTime() + (week - 1) * 7 * 86400000);
    const days = [];
    for (let i = 0; i < 7; i++) {
      days.push(new Date(monday.getTime() + i * 86400000));
    }
    return days;
  }

  function fmtDate(d) { return (d.getMonth() + 1) + "." + d.getDate(); }

  /** 课程是否在第 week 周上课 */
  function courseMatchesWeek(course, week) {
    if (week < course.weekStart || week > course.weekEnd) return false;
    if (course.parity === "odd") return week % 2 === 1;
    if (course.parity === "even") return week % 2 === 0;
    return true;
  }

  return {
    COLORS: COLORS,
    state: function () { return state; },
    load: load,
    save: save,
    reset: reset,
    addCourse: addCourse,
    updateCourse: updateCourse,
    removeCourse: removeCourse,
    updateSettings: updateSettings,
    addPeriod: addPeriod,
    removePeriod: removePeriod,
    updatePeriod: updatePeriod,
    resetPeriodsToDefault: resetPeriodsToDefault,
    exportData: exportData,
    importData: importData,
    autoWeek: autoWeek,
    weekDates: weekDates,
    fmtDate: fmtDate,
    toMin: toMin,
    toHM: toHM,
    parseDate: parseDate,
    todayStart: todayStart,
    courseMatchesWeek: courseMatchesWeek,
    uid: uid,
  };
})();
