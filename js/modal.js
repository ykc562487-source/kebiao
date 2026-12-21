/* ============================================================
 * modal.js — 弹窗：课程编辑、设置、确认，冲突检测，Toast
 * ============================================================ */
window.TT = window.TT || {};

TT.modal = (function () {
  const store = TT.store;
  const DAY_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
  let editingId = null;          // 正在编辑的课程 id（null = 新增）
  let selectedColor = store.COLORS[0];
  let confirmOkHandler = null;

  /* ==================== 弹窗基础 ==================== */
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
  }

  function closeAllModals() {
    ["course-modal", "settings-modal", "confirm-modal"].forEach(closeModal);
  }

  /* ==================== 课程编辑 ==================== */
  function openCourseModal(courseId) {
    const state = store.state();
    const maxP = state.settings.periods.length;

    editingId = courseId || null;
    const course = courseId
      ? state.courses.find(function (c) { return c.id === courseId; })
      : null;

    document.getElementById("course-modal-title").textContent = course ? "编辑课程" : "添加课程";
    document.getElementById("delete-course-btn").classList.toggle("hidden", !course);

    // 星期选项
    const daySel = document.getElementById("c-day");
    daySel.textContent = "";
    const dayCount = state.settings.showWeekends ? 7 : 5;
    for (let i = 1; i <= dayCount; i++) {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = DAY_NAMES[i - 1];
      daySel.appendChild(opt);
    }

    // 节次选项
    const startSel = document.getElementById("c-start-period");
    const endSel = document.getElementById("c-end-period");
    startSel.textContent = "";
    endSel.textContent = "";
    for (let i = 1; i <= maxP; i++) {
      const p = state.settings.periods[i - 1];
      const opt1 = document.createElement("option");
      opt1.value = String(i);
      opt1.textContent = "第" + i + "节 " + p.start;
      startSel.appendChild(opt1);
      const opt2 = document.createElement("option");
      opt2.value = String(i);
      opt2.textContent = "第" + i + "节 " + p.end + " 止";
      endSel.appendChild(opt2);
    }

    // 颜色选择
    renderColorPicker(store.COLORS, course ? course.color : selectedColor);

    // 填值
    const c = course || {
      name: "", teacher: "", location: "",
      day: 1, startPeriod: 1, endPeriod: Math.min(2, maxP),
      weekStart: 1, weekEnd: Math.min(16, state.settings.totalWeeks),
      parity: "all",
    };
    document.getElementById("c-name").value = c.name;
    document.getElementById("c-teacher").value = c.teacher;
    document.getElementById("c-location").value = c.location;
    daySel.value = String(c.day <= dayCount ? c.day : 1);
    startSel.value = String(c.startPeriod);
    endSel.value = String(c.endPeriod);
    document.getElementById("c-week-start").value = c.weekStart;
    document.getElementById("c-week-end").value = c.weekEnd;
    document.getElementById("c-parity").value = c.parity;

    // 起止节次联动
    syncPeriodOptions();

    openModal("course-modal");
    setTimeout(function () { document.getElementById("c-name").focus(); }, 50);
  }

  function renderColorPicker(colors, current) {
    const box = document.getElementById("c-colors");
    box.textContent = "";
    selectedColor = colors.indexOf(current) >= 0 ? current : colors[0];
    colors.forEach(function (color) {
      const sw = document.createElement("div");
      sw.className = "color-swatch" + (color === selectedColor ? " selected" : "");
      sw.style.background = color;
      sw.setAttribute("role", "radio");
      sw.setAttribute("aria-checked", String(color === selectedColor));
      sw.addEventListener("click", function () {
        selectedColor = color;
        box.querySelectorAll(".color-swatch").forEach(function (el) {
          el.classList.toggle("selected", el === sw);
          el.setAttribute("aria-checked", el === sw ? "true" : "false");
        });
      });
      box.appendChild(sw);
    });
  }

  function syncPeriodOptions() {
    const startSel = document.getElementById("c-start-period");
    const endSel = document.getElementById("c-end-period");
    const startVal = parseInt(startSel.value, 10);
    Array.prototype.forEach.call(endSel.options, function (opt) {
      opt.disabled = parseInt(opt.value, 10) < startVal;
    });
    if (parseInt(endSel.value, 10) < startVal) endSel.value = startSel.value;
  }

  function collectCourseForm() {
    const state = store.state();
    const name = document.getElementById("c-name").value.trim();
    const weekStart = parseInt(document.getElementById("c-week-start").value, 10);
    const weekEnd = parseInt(document.getElementById("c-week-end").value, 10);

    if (!name) {
      toast("请填写课程名称", true);
      return null;
    }
    if (isNaN(weekStart) || isNaN(weekEnd) || weekStart < 1 || weekEnd > state.settings.totalWeeks || weekStart > weekEnd) {
      toast("周次范围无效（1 - " + state.settings.totalWeeks + " 周，且起始周不能大于结束周）", true);
      return null;
    }

    const course = {
      name: name,
      teacher: document.getElementById("c-teacher").value.trim(),
      location: document.getElementById("c-location").value.trim(),
      day: parseInt(document.getElementById("c-day").value, 10),
      startPeriod: parseInt(document.getElementById("c-start-period").value, 10),
      endPeriod: parseInt(document.getElementById("c-end-period").value, 10),
      weekStart: weekStart,
      weekEnd: weekEnd,
      parity: document.getElementById("c-parity").value,
      color: selectedColor,
    };
    return course;
  }

  function saveCourse() {
    const draft = collectCourseForm();
    if (!draft) return;

    // 冲突检测（排除自身）
    const conflicts = findConflicts(draft, editingId);
    const doSave = function () {
      let result;
      if (editingId) {
        result = store.updateCourse(editingId, draft);
        toast("已保存「" + result.name + "」");
      } else {
        result = store.addCourse(draft);
        toast("已添加「" + result.name + "」");
      }
      closeModal("course-modal");
      TT.app.refresh();
    };

    if (conflicts.length) {
      const names = conflicts.map(function (c) {
        return "「" + c.name + "」（周" + DAY_NAMES[c.day - 1] + " " + c.startPeriod + "-" + c.endPeriod + "节）";
      }).join("、");
      confirm({
        title: "检测到时间冲突",
        message: "该课程与以下课程时间重叠：\n" + names + "\n\n确定仍要保存吗？",
        danger: true,
        onOk: doSave,
      });
    } else {
      doSave();
    }
  }

  /** 冲突检测：同天、节次区间重叠、周次有交集、单双周可能同周 */
  function findConflicts(draft, excludeId) {
    const state = store.state();
    return state.courses.filter(function (c) {
      if (excludeId && c.id === excludeId) return false;
      if (c.day !== draft.day) return false;
      if (draft.startPeriod > c.endPeriod || draft.endPeriod < c.startPeriod) return false;
      if (draft.weekStart > c.weekEnd || draft.weekEnd < c.weekStart) return false;
      // 单双周完全错开则不冲突
      if ((draft.parity === "odd" && c.parity === "even") || (draft.parity === "even" && c.parity === "odd")) return false;
      return true;
    });
  }

  function deleteCourse() {
    if (!editingId) return;
    const course = store.state().courses.find(function (c) { return c.id === editingId; });
    if (!course) return;
    confirm({
      title: "删除课程",
      message: "确定要删除「" + course.name + "」吗？此操作不可撤销。",
      danger: true,
      onOk: function () {
        store.removeCourse(editingId);
        closeModal("course-modal");
        toast("已删除「" + course.name + "」");
        TT.app.refresh();
      },
    });
  }

  /* ==================== 设置 ==================== */
  function openSettingsModal() {
    const s = store.state().settings;
    document.getElementById("s-semester-start").value = s.semesterStart;
    document.getElementById("s-total-weeks").value = s.totalWeeks;
    document.getElementById("s-show-weekends").checked = s.showWeekends;
    document.getElementById("s-theme").value = s.theme;
    renderPeriodList();
    openModal("settings-modal");
  }

  function renderPeriodList() {
    const s = store.state().settings;
    const list = document.getElementById("period-list");
    list.textContent = "";

    s.periods.forEach(function (p, idx) {
      const item = document.createElement("div");
      item.className = "period-item";

      const indexLabel = document.createElement("span");
      indexLabel.className = "period-index";
      indexLabel.textContent = "第 " + (idx + 1) + " 节";
      item.appendChild(indexLabel);

      const startInput = document.createElement("input");
      startInput.type = "time";
      startInput.value = p.start;
      startInput.addEventListener("change", function () {
        store.updatePeriod(idx, { start: startInput.value });
      });
      item.appendChild(startInput);

      const dash = document.createElement("span");
      dash.className = "period-dash";
      dash.textContent = "–";
      item.appendChild(dash);

      const endInput = document.createElement("input");
      endInput.type = "time";
      endInput.value = p.end;
      endInput.addEventListener("change", function () {
        store.updatePeriod(idx, { end: endInput.value });
      });
      item.appendChild(endInput);

      const delBtn = document.createElement("button");
      delBtn.className = "btn btn-icon";
      delBtn.type = "button";
      delBtn.title = "删除该节";
      delBtn.textContent = "🗑";
      delBtn.addEventListener("click", function () {
        if (s.periods.length <= 1) {
          toast("至少保留一节", true);
          return;
        }
        store.removePeriod(idx);
        renderPeriodList();
      });
      item.appendChild(delBtn);

      list.appendChild(item);
    });
  }

  function addPeriodRow() {
    store.addPeriod();
    renderPeriodList();
  }

  function resetPeriods() {
    confirm({
      title: "恢复默认节次",
      message: "将节次时间恢复为学校默认的 10 节（第1节 08:00 开始，最晚 20:05 结束）。已录入的课程不受影响，仅时间轴改变。确定吗？",
      onOk: function () {
        store.resetPeriodsToDefault();
        renderPeriodList();
        toast("节次时间已恢复为学校默认");
        TT.app.refresh();
      },
    });
  }

  function saveSettings() {
    const semesterStart = document.getElementById("s-semester-start").value;
    const totalWeeks = parseInt(document.getElementById("s-total-weeks").value, 10);
    const showWeekends = document.getElementById("s-show-weekends").checked;
    const theme = document.getElementById("s-theme").value;

    if (isNaN(totalWeeks) || totalWeeks < 1 || totalWeeks > 40) {
      toast("总周数需在 1 - 40 之间", true);
      return;
    }
    if (semesterStart && !store.parseDate(semesterStart)) {
      toast("开学日期格式无效", true);
      return;
    }

    // 校验节次时间
    const periods = store.state().settings.periods;
    for (let i = 0; i < periods.length; i++) {
      if (!/^\d{2}:\d{2}$/.test(periods[i].start) || !/^\d{2}:\d{2}$/.test(periods[i].end) ||
          store.toMin(periods[i].end) <= store.toMin(periods[i].start)) {
        toast("第 " + (i + 1) + " 节的起止时间无效（结束须晚于开始）", true);
        return;
      }
    }

    store.updateSettings({ semesterStart: semesterStart, totalWeeks: totalWeeks, showWeekends: showWeekends, theme: theme });
    closeModal("settings-modal");
    toast("设置已保存");
    TT.app.refresh();
  }

  /* ==================== 数据管理 ==================== */
  function exportJson() {
    const blob = new Blob([store.exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    const stamp = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    a.href = url;
    a.download = "课表备份-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("已导出备份文件");
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = function () {
      confirm({
        title: "导入数据",
        message: "导入将覆盖当前所有课程与设置，确定继续吗？",
        danger: true,
        onOk: function () {
          const result = store.importData(String(reader.result));
          if (result.ok) {
            toast("导入成功，共 " + result.count + " 门课程");
            TT.app.refresh();
          } else {
            toast(result.error || "导入失败", true);
          }
        },
      });
    };
    reader.onerror = function () {
      toast("文件读取失败", true);
    };
    reader.readAsText(file);
  }

  function resetData() {
    confirm({
      title: "清空全部数据",
      message: "将删除所有课程并恢复默认设置，此操作不可撤销。确定继续吗？",
      danger: true,
      onOk: function () {
        store.reset();
        closeAllModals();
        toast("已清空全部数据");
        TT.app.refresh();
      },
    });
  }

  /* ==================== 确认弹窗 ==================== */
  function confirm(opts) {
    document.getElementById("confirm-title").textContent = opts.title || "确认";
    const msgEl = document.getElementById("confirm-message");
    msgEl.textContent = opts.message || "";
    msgEl.style.whiteSpace = "pre-line";
    confirmOkHandler = opts.onOk || null;

    const okBtn = document.getElementById("confirm-ok-btn");
    okBtn.className = "btn " + (opts.danger ? "btn-danger" : "btn-primary");

    openModal("confirm-modal");
  }

  /* ==================== Toast ==================== */
  let toastTimer = null;
  function toast(message, isError) {
    const el = document.getElementById("toast");
    el.textContent = message;
    el.className = "toast" + (isError ? " error" : "");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, 2600);
  }

  /* ==================== 内部事件绑定 ==================== */
  function bindInternal() {
    document.getElementById("confirm-ok-btn").addEventListener("click", function () {
      closeModal("confirm-modal");
      const fn = confirmOkHandler;
      confirmOkHandler = null;
      if (fn) fn();
    });
  }

  bindInternal();

  return {
    openCourseModal: openCourseModal,
    openSettingsModal: openSettingsModal,
    saveCourse: saveCourse,
    deleteCourse: deleteCourse,
    saveSettings: saveSettings,
    addPeriodRow: addPeriodRow,
    resetPeriods: resetPeriods,
    exportJson: exportJson,
    importJson: importJson,
    resetData: resetData,
    confirm: confirm,
    closeAllModals: closeAllModals,
    toast: toast,
    findConflicts: findConflicts,
  };
})();
