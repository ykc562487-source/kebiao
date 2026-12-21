/* ============================================================
 * render.js — 课表渲染：网格、时间轴、课程块、周次过滤、当前时间线
 * ============================================================ */
window.TT = window.TT || {};

TT.render = (function () {
  const store = TT.store;
  const DAY_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
  let nowTimer = null;

  /** 今天在网格中的列号（1=周一 … 7=周日） */
  function todayDayCol() {
    return new Date().getDay() || 7;
  }

  /* ---------- 主入口 ---------- */
  function renderAll(view) {
    const state = store.state();
    const days = state.settings.showWeekends ? 7 : 5;
    renderHeader(view, days);
    renderGrid(view.week, days);
    renderCourses(view.week, days);
    updateNowLine(view.week, days);
    updateEmptyHint(days);
  }

  /* ---------- 顶栏周次信息 ---------- */
  function renderHeader(view, days) {
    const state = store.state();
    const dates = store.weekDates(view.week);

    const weekLabel = document.getElementById("week-label");
    const weekRange = document.getElementById("week-range");
    const semesterTag = document.getElementById("semester-tag");

    weekLabel.textContent = "第 " + view.week + " 周";
    if (view.week === store.autoWeek()) weekLabel.textContent += "（当前周）";
    weekRange.textContent = store.fmtDate(dates[0]) + " — " + store.fmtDate(dates[days - 1]);

    if (state.settings.semesterStart) {
      semesterTag.textContent = "学期 " + state.settings.totalWeeks + " 周 · 开学 " + state.settings.semesterStart;
    } else {
      semesterTag.textContent = "共 " + state.settings.totalWeeks + " 周 · 未设置开学日期";
    }
  }

  /* ---------- 网格骨架 ---------- */
  function renderGrid(week, days) {
    const state = store.state();
    const periods = state.settings.periods;
    if (!periods.length) return;

    const dates = store.weekDates(week);

    const timetable = document.getElementById("timetable");
    const gridHead = document.createElement("div");
    gridHead.className = "grid-head";
    gridHead.style.gridTemplateColumns = "64px repeat(" + days + ", 1fr)";

    const corner = document.createElement("div");
    corner.className = "corner-cell";
    gridHead.appendChild(corner);

    const todayDow = todayDayCol();
    for (let i = 1; i <= days; i++) {
      const dh = document.createElement("div");
      dh.className = "day-head" + (i === todayDow ? " today" : "");
      const nameSpan = document.createElement("span");
      nameSpan.textContent = DAY_NAMES[i - 1];
      dh.appendChild(nameSpan);
      const dateSpan = document.createElement("span");
      dateSpan.className = "day-date";
      dateSpan.textContent = store.fmtDate(dates[i - 1]);
      dh.appendChild(dateSpan);
      gridHead.appendChild(dh);
    }

    const body = document.createElement("div");
    body.className = "grid-body";
    body.style.gridTemplateColumns = "64px repeat(" + days + ", 1fr)";

    const firstStart = minStart(periods);
    const lastEnd = maxEnd(periods);
    const totalMin = Math.max(lastEnd - firstStart, 1);
    const height = Math.round(totalMin * pxPerMin());
    body.style.height = height + "px";

    // 时间列
    const timeCol = document.createElement("div");
    timeCol.className = "time-col";
    periods.forEach(function (p, idx) {
      const label = document.createElement("div");
      label.className = "time-label";
      // 贴在每一节行的顶部，和学校 App 一致，避免视觉上错位到上一行
      label.style.top = (store.toMin(p.start) - firstStart) * pxPerMin() + 2 + "px";
      const no = document.createElement("span");
      no.className = "period-no";
      no.textContent = (idx + 1) + "节";
      const timeStart = document.createElement("span");
      timeStart.className = "time-start";
      timeStart.textContent = p.start;
      const timeEnd = document.createElement("span");
      timeEnd.className = "time-end";
      timeEnd.textContent = p.end;
      label.appendChild(no);
      label.appendChild(timeStart);
      label.appendChild(timeEnd);
      timeCol.appendChild(label);
    });
    body.appendChild(timeCol);

    // 天列
    for (let i = 1; i <= days; i++) {
      const col = document.createElement("div");
      col.className = "day-col" +
        (i === todayDow ? " today" : "") +
        (i >= 6 ? " weekend" : "");
      col.dataset.day = String(i);
      // 节次分割线
      periods.forEach(function (p) {
        const line = document.createElement("div");
        line.className = "period-line";
        line.style.top = (store.toMin(p.start) - firstStart) * pxPerMin() + "px";
        col.appendChild(line);
      });
      body.appendChild(col);
    }

    // 当前时间线（挂在 body 上）
    const nowLine = document.createElement("div");
    nowLine.className = "now-line hidden";
    nowLine.id = "now-line";
    body.appendChild(nowLine);

    timetable.textContent = "";
    timetable.appendChild(gridHead);
    timetable.appendChild(body);
  }

  /* ---------- 课程块 ---------- */
  function renderCourses(week, days) {
    const state = store.state();
    const periods = state.settings.periods;
    if (!periods.length) return;

    const firstStart = minStart(periods);
    const todayDow = todayDayCol();

    const byDay = {};
    for (let i = 1; i <= days; i++) byDay[i] = [];

    state.courses.forEach(function (course) {
      if (course.day <= days) byDay[course.day].push(course);
    });

    Object.keys(byDay).forEach(function (dayStr) {
      const day = parseInt(dayStr, 10);
      const col = document.querySelector('.day-col[data-day="' + dayStr + '"]');
      if (!col) return;
      // 清掉旧的课程块
      col.querySelectorAll(".course").forEach(function (el) { el.remove(); });

      const layout = assignColumns(byDay[day]);
      layout.items.forEach(function (item) {
        const course = item.course;
        // 防御：节次配置变更后课程引用可能越界
        const sp = Math.min(course.startPeriod, periods.length);
        const ep = Math.max(Math.min(course.endPeriod, periods.length), sp);
        const startMin = store.toMin(periods[sp - 1].start);
        const endMin = store.toMin(periods[ep - 1].end);
        const inWeek = store.courseMatchesWeek(course, week);

        const el = document.createElement("div");
        el.className = "course" +
          (inWeek ? "" : " not-in-week") +
          (endMin - startMin < 45 ? " compact" : "");
        el.dataset.id = course.id;
        el.style.background = course.color;
        el.style.top = (startMin - firstStart) * pxPerMin() + 1 + "px";
        el.style.height = Math.max((endMin - startMin) * pxPerMin() - 3, 20) + "px";
        el.style.left = "calc(" + (item.col * 100 / layout.cols) + "% + " + (item.col * 3 + 2) + "px)";
        el.style.width = "calc(" + (100 / layout.cols) + "% - " + ((layout.cols - 1) * 3 + 4) + "px)";

        const name = document.createElement("div");
        name.className = "c-name";
        name.textContent = course.name;
        el.appendChild(name);

        const meta = document.createElement("div");
        meta.className = "c-meta";
        const metaParts = [];
        if (course.teacher) metaParts.push(course.teacher);
        if (course.location) metaParts.push("@" + course.location);
        meta.textContent = metaParts.join(" · ");
        el.appendChild(meta);

        const time = document.createElement("div");
        time.className = "c-time";
        const weeksText = course.weekStart === course.weekEnd
          ? "第" + course.weekStart + "周"
          : course.weekStart + "-" + course.weekEnd + "周";
        const parityText = course.parity === "odd" ? "单周" : course.parity === "even" ? "双周" : "";
        time.textContent = sp + "-" + ep + "节 · " + weeksText +
          (parityText ? " " + parityText : "");
        el.appendChild(time);

        el.title = course.name + "｜" + weeksText +
          (course.teacher ? "｜" + course.teacher : "") +
          (course.location ? "｜" + course.location : "");

        // 正在上课高亮
        if (inWeek && day === todayDow && isNowInCourse(course, startMin, endMin)) {
          el.classList.add("ongoing");
        }

        el.addEventListener("click", function () {
          TT.modal.openCourseModal(course.id);
        });
        col.appendChild(el);
      });
    });
  }

  /* ---------- 重叠课程横向并排（贪心列分配） ---------- */
  function assignColumns(list) {
    const sorted = list.slice().sort(function (a, b) {
      return a.startPeriod - b.startPeriod || (b.endPeriod - a.endPeriod);
    });
    const colEnds = []; // 每列占用到的节次
    const items = [];
    sorted.forEach(function (course) {
      let col = -1;
      for (let i = 0; i < colEnds.length; i++) {
        if (colEnds[i] <= course.startPeriod - 1 + 0.01) { col = i; break; }
      }
      if (col === -1) { col = colEnds.length; colEnds.push(course.endPeriod); }
      else colEnds[col] = Math.max(colEnds[col], course.endPeriod);
      items.push({ course: course, col: col });
    });
    return { items: items, cols: Math.max(colEnds.length, 1) };
  }

  function isNowInCourse(course, startMin, endMin) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return nowMin >= startMin && nowMin < endMin;
  }

  /* ---------- 当前时间线 ---------- */
  function updateNowLine(week, days) {
    const state = store.state();
    const periods = state.settings.periods;
    const line = document.getElementById("now-line");
    if (!line) return;

    // 仅当显示的是当前周时展示时间线
    if (week !== store.autoWeek()) { line.classList.add("hidden"); return; }

    const now = new Date();
    const todayDow = now.getDay() || 7;

    if (todayDow < 1 || todayDow > days) { line.classList.add("hidden"); return; }

    const firstStart = minStart(periods);
    const lastEnd = maxEnd(periods);
    const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    if (nowMin < firstStart || nowMin > lastEnd) { line.classList.add("hidden"); return; }

    line.classList.remove("hidden");
    line.style.top = (nowMin - firstStart) * pxPerMin() + "px";
  }

  function startNowTimer(getView) {
    stopNowTimer();
    nowTimer = setInterval(function () {
      if (!getView) return;
      const view = getView();
      updateNowLine(view.week, TT.store.state().settings.showWeekends ? 7 : 5);
    }, 30000);
  }

  function stopNowTimer() {
    if (nowTimer) { clearInterval(nowTimer); nowTimer = null; }
  }

  /* ---------- 空状态 ---------- */
  function updateEmptyHint(days) {
    const state = store.state();
    const timetable = document.getElementById("timetable");
    let hint = document.getElementById("empty-hint");
    if (state.courses.length === 0) {
      if (!hint) {
        hint = document.createElement("div");
        hint.id = "empty-hint";
        hint.className = "empty-hint";
        hint.innerHTML = '<div class="empty-hint-icon">🗓️</div><p>还没有课程，点击右上角「添加课程」开始安排你的学期吧</p>';
        timetable.appendChild(hint);
      }
    } else if (hint) {
      hint.remove();
    }
  }

  /* ---------- 辅助 ---------- */
  function pxPerMin() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--px-per-min")) || 1;
  }

  function minStart(periods) {
    return periods.reduce(function (m, p) { return Math.min(m, store.toMin(p.start)); }, Infinity);
  }

  function maxEnd(periods) {
    return periods.reduce(function (m, p) { return Math.max(m, store.toMin(p.end)); }, -Infinity);
  }

  /* ---------- 主题 ---------- */
  function applyTheme(theme) {
    let resolved = theme;
    if (resolved === "auto") {
      resolved = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", resolved);
  }

  return {
    renderAll: renderAll,
    startNowTimer: startNowTimer,
    stopNowTimer: stopNowTimer,
    applyTheme: applyTheme,
    assignColumns: assignColumns,
  };
})();
