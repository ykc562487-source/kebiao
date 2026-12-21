/* ============================================================
 * app.js — 应用入口：初始化、事件绑定、周次导航
 * ============================================================ */
window.TT = window.TT || {};

TT.app = (function () {
  const store = TT.store;
  const render = TT.render;
  const modal = TT.modal;

  // 视图状态：当前显示第几周
  let view = { week: 1 };

  function refresh() {
    const state = store.state();
    // 周次钳制到有效范围
    if (view.week < 1) view.week = 1;
    if (view.week > state.settings.totalWeeks) view.week = state.settings.totalWeeks;
    render.renderAll(view);
    render.applyTheme(state.settings.theme);
  }

  function goToWeek(week) {
    view.week = week;
    refresh();
  }

  function bindEvents() {
    // 周次导航
    document.getElementById("prev-week").addEventListener("click", function () {
      goToWeek(view.week - 1);
    });
    document.getElementById("next-week").addEventListener("click", function () {
      goToWeek(view.week + 1);
    });
    document.getElementById("today-btn").addEventListener("click", function () {
      goToWeek(store.autoWeek());
      modal.toast("已回到第 " + view.week + " 周");
    });

    // 头部按钮
    document.getElementById("add-course-btn").addEventListener("click", function () {
      modal.openCourseModal(null);
    });
    document.getElementById("settings-btn").addEventListener("click", function () {
      modal.openSettingsModal();
    });

    // 课程弹窗
    document.getElementById("save-course-btn").addEventListener("click", modal.saveCourse);
    document.getElementById("delete-course-btn").addEventListener("click", modal.deleteCourse);
    document.getElementById("c-start-period").addEventListener("change", function () {
      // 联动结束节次（modal 内部函数通过重新触发实现）
      syncCoursePeriods();
    });
    document.getElementById("course-form").addEventListener("submit", function (e) {
      e.preventDefault();
      modal.saveCourse();
    });

    // 设置弹窗
    document.getElementById("save-settings-btn").addEventListener("click", modal.saveSettings);
    document.getElementById("add-period-btn").addEventListener("click", modal.addPeriodRow);
    document.getElementById("reset-periods-btn").addEventListener("click", modal.resetPeriods);
    document.getElementById("export-btn").addEventListener("click", modal.exportJson);
    document.getElementById("import-btn").addEventListener("click", function () {
      document.getElementById("import-file").click();
    });
    document.getElementById("import-file").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) {
        modal.importJson(e.target.files[0]);
      }
      e.target.value = "";
    });
    document.getElementById("reset-btn").addEventListener("click", modal.resetData);

    // 确认弹窗（回调绑定在 modal.js 内部）
    // 弹窗关闭（✕ 按钮 / 取消按钮 / 点击遮罩）
    document.querySelectorAll("[data-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.getElementById(btn.getAttribute("data-close")).classList.add("hidden");
      });
    });
    document.querySelectorAll(".modal-backdrop").forEach(function (backdrop) {
      backdrop.addEventListener("mousedown", function (e) {
        if (e.target === backdrop) backdrop.classList.add("hidden");
      });
    });

    // Esc 关闭弹窗
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") modal.closeAllModals();
    });

    // 跟随系统主题变化（auto 模式）
    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
        const theme = store.state().settings.theme;
        if (theme === "auto") render.applyTheme("auto");
      });
    }
  }

  // 课程表单：开始节次变化时联动结束节次
  function syncCoursePeriods() {
    const startSel = document.getElementById("c-start-period");
    const endSel = document.getElementById("c-end-period");
    const startVal = parseInt(startSel.value, 10);
    Array.prototype.forEach.call(endSel.options, function (opt) {
      opt.disabled = parseInt(opt.value, 10) < startVal;
    });
    if (parseInt(endSel.value, 10) < startVal) endSel.value = startSel.value;
  }

  function init() {
    store.load();
    view.week = store.autoWeek();
    bindEvents();
    render.startNowTimer(function () { return view; });
    refresh();
  }

  return {
    init: init,
    refresh: refresh,
    goToWeek: goToWeek,
    getView: function () { return view; },
  };
})();

document.addEventListener("DOMContentLoaded", TT.app.init);
