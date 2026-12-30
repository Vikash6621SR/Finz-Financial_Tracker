"use strict";

document.addEventListener("DOMContentLoaded", () => {
  /* =====================================================
       ELEMENTS
       ===================================================== */

  const sidebar = document.getElementById("sidebar");

  const sidebarOverlay = document.getElementById("sidebarOverlay");

  const menuButton = document.getElementById("menuButton");

  const closeSidebar = document.getElementById("closeSidebar");

  const logoutButton = document.getElementById("logoutButton");

  const settingsLogout = document.getElementById("settingsLogout");

  const userAvatar = document.getElementById("userAvatar");

  const userName = document.getElementById("userName");

  const userEmail = document.getElementById("userEmail");

  const currency = document.getElementById("currency");

  const dateFormat = document.getElementById("dateFormat");

  const weekStart = document.getElementById("weekStart");

  const budgetAlerts = document.getElementById("budgetAlerts");

  const recurringAlerts = document.getElementById("recurringAlerts");

  const monthlySummary = document.getElementById("monthlySummary");

  const saveSettings = document.getElementById("saveSettings");

  const resetSettings = document.getElementById("resetSettings");

  const exportBackup = document.getElementById("exportBackup");

  const importBackup = document.getElementById("importBackup");

  const importBackupInput = document.getElementById("importBackupInput");

  const clearFinancialData = document.getElementById("clearFinancialData");

  const toast = document.getElementById("toast");

  const toastIcon = document.getElementById("toastIcon");

  const toastMessage = document.getElementById("toastMessage");

  /* =====================================================
       STATE
       ===================================================== */

  const STORAGE_KEY = "financeTrackerSettings";

  let toastTimer = null;

  /* =====================================================
       INIT
       ===================================================== */

  init();

  function init() {
    setupEvents();

    loadUser();

    loadSettings();
  }

  /* =====================================================
       EVENTS
       ===================================================== */

  function setupEvents() {
    menuButton?.addEventListener("click", openSidebar);

    closeSidebar?.addEventListener("click", closeSidebarMenu);

    sidebarOverlay?.addEventListener("click", closeSidebarMenu);

    window.addEventListener("resize", () => {
      if (window.innerWidth > 950) {
        closeSidebarMenu();
      }
    });

    saveSettings?.addEventListener("click", savePreferences);

    resetSettings?.addEventListener("click", resetPreferences);

    exportBackup?.addEventListener("click", handleExportBackup);

    importBackup?.addEventListener("click", () => {
      importBackupInput?.click();
    });

    importBackupInput?.addEventListener("change", handleImportBackup);

    clearFinancialData?.addEventListener("click", handleClearFinancialData);

    logoutButton?.addEventListener("click", handleLogout);

    settingsLogout?.addEventListener("click", handleLogout);
  }

  /* =====================================================
       SIDEBAR
       ===================================================== */

  function openSidebar() {
    sidebar.classList.add("open");

    sidebarOverlay.classList.add("active");

    document.body.style.overflow = "hidden";
  }

  function closeSidebarMenu() {
    sidebar.classList.remove("open");

    sidebarOverlay.classList.remove("active");

    document.body.style.overflow = "";
  }

  /* =====================================================
       USER
       ===================================================== */

  async function loadUser() {
    /*
     * The settings page can work without
     * the user endpoint, so failure here
     * does not break settings.
     */

    try {
      if (typeof getCurrentUser === "function") {
        const response = await getCurrentUser();

        const user = response?.user || response?.data || response;

        if (user) {
          const name =
            user.name || user.fullName || user.username || user.email || "User";

          const email = user.email || "Account";

          userName.textContent = name;

          userEmail.textContent = email;

          userAvatar.textContent = getInitials(name);
        }
      }
    } catch (error) {
      console.warn("Could not load user information.", error);
      if (error && (error.status === 401 || error.status === 403)) {
        window.location.replace("login.html");
      }
    }
  }

  function getInitials(name) {
    const value = String(name || "").trim();

    if (!value) {
      return "U";
    }

    const parts = value.split(/\s+/);

    if (parts.length === 1) {
      return parts[0].substring(0, 2).toUpperCase();
    }

    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /* =====================================================
       LOAD SETTINGS
       ===================================================== */

  function loadSettings() {
    let saved = null;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);

      if (raw) {
        saved = JSON.parse(raw);
      }
    } catch (error) {
      console.warn("Could not read saved settings.", error);
    }

    /*
     * These are preferences, not financial
     * records. We use sensible application
     * defaults only when the user has never
     * saved preferences.
     */

    const settings = {
      currency: saved?.currency || "INR",

      dateFormat: saved?.dateFormat || "DD/MM/YYYY",

      weekStart: saved?.weekStart || "monday",

      budgetAlerts: saved?.budgetAlerts ?? true,

      recurringAlerts: saved?.recurringAlerts ?? true,

      monthlySummary: saved?.monthlySummary ?? true,
    };

    applySettings(settings);
  }

  /* =====================================================
       APPLY
       ===================================================== */

  function applySettings(settings) {
    currency.value = settings.currency;

    dateFormat.value = settings.dateFormat;

    weekStart.value = settings.weekStart;

    budgetAlerts.checked = Boolean(settings.budgetAlerts);

    recurringAlerts.checked = Boolean(settings.recurringAlerts);

    monthlySummary.checked = Boolean(settings.monthlySummary);
  }

  /* =====================================================
       GET SETTINGS
       ===================================================== */

  function getSettings() {
    return {
      currency: currency.value,

      dateFormat: dateFormat.value,

      weekStart: weekStart.value,

      budgetAlerts: budgetAlerts.checked,

      recurringAlerts: recurringAlerts.checked,

      monthlySummary: monthlySummary.checked,
    };
  }

  /* =====================================================
       SAVE
       ===================================================== */

  async function savePreferences() {
    const settings = getSettings();

    try {
      if (
        typeof FinanceAPI !== "undefined" &&
        FinanceAPI.settings &&
        typeof FinanceAPI.settings.update === "function"
      ) {
        await FinanceAPI.settings.update(settings);
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        localStorage.setItem("financeTrackerCurrency", settings.currency);
        localStorage.setItem("financeTrackerDateFormat", settings.dateFormat);
      }

      showToast("Settings saved successfully.");
    } catch (error) {
      console.error("Settings save failed:", error);

      showToast("Unable to save settings.", "error");
    }
  }

  /* =====================================================
       RESET
       ===================================================== */

  async function resetPreferences() {
    const confirmed = window.confirm("Reset your application preferences?");

    if (!confirmed) {
      return;
    }

    const defaults = {
      currency: "INR",

      dateFormat: "DD/MM/YYYY",

      weekStart: "monday",

      budgetAlerts: true,

      recurringAlerts: true,

      monthlySummary: true,
    };

    applySettings(defaults);

    try {
      if (
        typeof FinanceAPI !== "undefined" &&
        FinanceAPI.settings &&
        typeof FinanceAPI.settings.update === "function"
      ) {
        await FinanceAPI.settings.update(defaults);
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
        localStorage.setItem("financeTrackerCurrency", defaults.currency);
        localStorage.setItem("financeTrackerDateFormat", defaults.dateFormat);
      }

      showToast("Settings reset successfully.");
    } catch (error) {
      console.error("Could not reset settings.", error);

      showToast("Unable to reset settings.", "error");
    }
  }

  /* =====================================================
       BACKUP EXPORT / IMPORT / CLEAR
       ===================================================== */

  function handleExportBackup() {
    try {
      if (
        typeof FinanceAPI === "undefined" ||
        !FinanceAPI.backup ||
        typeof FinanceAPI.backup.exportData !== "function"
      ) {
        showToast("Backup utility is unavailable.", "error");
        return;
      }

      const payload = FinanceAPI.backup.exportData();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const today = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.download = `finance-tracker-backup-${today}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showToast("Backup exported successfully.");
    } catch (error) {
      console.error("Backup export failed:", error);
      showToast(error?.message || "Unable to export backup.", "error");
    }
  }

  function handleImportBackup(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        FinanceAPI.backup.importData(parsed);
        loadSettings();
        showToast("Backup restored successfully.");
      } catch (error) {
        console.error("Backup import failed:", error);
        showToast(error?.message || "Invalid backup file.", "error");
      } finally {
        event.target.value = "";
      }
    };
    reader.onerror = () => {
      showToast("Unable to read backup file.", "error");
      event.target.value = "";
    };
    reader.readAsText(file);
  }

  function handleClearFinancialData() {
    const confirmed = window.confirm(
      "Are you sure you want to delete all accounts, transactions, budgets, savings goals, and recurring items? Your profile will be kept.",
    );
    if (!confirmed) {
      return;
    }

    try {
      FinanceAPI.backup.resetFinancialData();
      showToast("All local financial records cleared.");
    } catch (error) {
      console.error("Clear data failed:", error);
      showToast(error?.message || "Unable to clear data.", "error");
    }
  }

  /* =====================================================
       LOGOUT
       ===================================================== */

  async function handleLogout() {
    try {
      if (typeof logoutUser === "function") {
        await logoutUser();
      }
    } catch (error) {
      console.warn("Logout error:", error);
    } finally {
      window.location.href = "login.html";
    }
  }

  /* =====================================================
       TOAST
       ===================================================== */

  function showToast(message, type = "success") {
    clearTimeout(toastTimer);

    toastMessage.textContent = message;

    if (type === "error") {
      toastIcon.className = "fa-solid fa-circle-exclamation";

      toastIcon.style.color = "#f87171";
    } else {
      toastIcon.className = "fa-solid fa-circle-check";

      toastIcon.style.color = "#4ade80";
    }

    toast.classList.add("show");

    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3000);
  }
});
