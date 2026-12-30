/* =========================================================
   FINANCE TRACKER
   LOCAL FRONTEND PERSISTENCE & API ENGINE
   100% Client-Side (localStorage) — No Backend Required
   ========================================================= */

"use strict";

(function (global) {
  const DB_KEY = "financeTrackerDB_v1";
  const SETTINGS_KEY = "financeTrackerSettings";

  const DEFAULT_CATEGORIES = [
    { id: "Salary", name: "Salary", type: "INCOME" },
    { id: "Freelance", name: "Freelance", type: "INCOME" },
    { id: "Business", name: "Business", type: "INCOME" },
    { id: "Investment", name: "Investment", type: "INCOME" },
    { id: "Gift", name: "Gift", type: "INCOME" },
    { id: "Food", name: "Food", type: "EXPENSE" },
    { id: "Groceries", name: "Groceries", type: "EXPENSE" },
    { id: "Dining", name: "Dining", type: "EXPENSE" },
    { id: "Transport", name: "Transport", type: "EXPENSE" },
    { id: "Housing", name: "Housing", type: "EXPENSE" },
    { id: "Rent", name: "Rent", type: "EXPENSE" },
    { id: "Utilities", name: "Utilities", type: "EXPENSE" },
    { id: "Shopping", name: "Shopping", type: "EXPENSE" },
    { id: "Entertainment", name: "Entertainment", type: "EXPENSE" },
    { id: "Healthcare", name: "Healthcare", type: "EXPENSE" },
    { id: "Education", name: "Education", type: "EXPENSE" },
    { id: "Travel", name: "Travel", type: "EXPENSE" },
    { id: "Subscriptions", name: "Subscriptions", type: "EXPENSE" },
    { id: "Insurance", name: "Insurance", type: "EXPENSE" },
    { id: "Savings", name: "Savings", type: "EXPENSE" },
    { id: "Other", name: "Other", type: "EXPENSE" },
  ];

  const DEFAULT_SETTINGS = {
    currency: "INR",
    dateFormat: "DD/MM/YYYY",
    weekStart: "monday",
    budgetAlerts: true,
    recurringAlerts: true,
    monthlySummary: true,
  };

  /* =========================================================
     PURE-JS SHA-256 (works on file:// and https:// alike)
     ========================================================= */

  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }

    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = "";
    const words = [];
    const asciiBitLength = ascii.length * 8;

    let hash = sha256.h || [];
    let k = sha256.k || [];
    let primeCounter = k.length;

    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    sha256.h = hash;
    sha256.k = k;

    hash = hash.slice(0, 8);

    const bytes = unescape(encodeURIComponent(ascii));
    const byteLength = bytes.length;
    const bitLength = byteLength * 8;

    const padded = bytes + "\x80";
    for (let i = 0; i < padded.length; i++) {
      words[i >> 2] |= padded.charCodeAt(i) << (((3 - i) % 4) * 8);
    }
    const totalWords = (((padded.length + 8) >> 6) + 1) * 16;
    while (words.length < totalWords) words.push(0);
    words[words.length - 1] = bitLength;
    words[words.length - 2] = Math.floor(bitLength / maxWord);

    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16);
      const oldHash = hash.slice(0);

      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = hash[0];
        const e = hash[4];

        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);

        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }

      for (let i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (let i = 0; i < 8; i++) {
      for (let j = 3; j >= 0; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? "0" : "") + b.toString(16);
      }
    }
    return result;
  }

  function hashPassword(password, salt) {
    return sha256(`${salt}:${String(password)}`);
  }

  /* =========================================================
     DATABASE HELPERS
     ========================================================= */

  function createEmptyUserData() {
    return {
      nextId: 1,
      accounts: [],
      transactions: [],
      budgets: [],
      savings: [],
      recurring: [],
      notifications: [],
      settings: { ...DEFAULT_SETTINGS },
    };
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            version: 1,
            nextUserId: parsed.nextUserId || 1,
            currentUserId: parsed.currentUserId ?? null,
            sessionActive: Boolean(parsed.sessionActive),
            users: Array.isArray(parsed.users) ? parsed.users : [],
            userData:
              parsed.userData && typeof parsed.userData === "object"
                ? parsed.userData
                : {},
          };
        }
      }
    } catch (error) {
      console.warn("Unable to parse local Finance Tracker DB:", error);
    }

    return {
      version: 1,
      nextUserId: 1,
      currentUserId: null,
      sessionActive: false,
      users: [],
      userData: {},
    };
  }

  function saveDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function sanitizeUser(user) {
    if (!user) return null;
    const { passwordHash, passwordSalt, ...safe } = user;
    return safe;
  }

  function syncLegacyUserKeys(safeUser, active) {
    try {
      if (active && safeUser) {
        const json = JSON.stringify(safeUser);
        localStorage.setItem("financeTrackerUser", json);
        localStorage.setItem("financeUser", json);
      } else {
        localStorage.removeItem("financeTrackerUser");
        localStorage.removeItem("financeUser");
      }
    } catch (error) {
      console.warn("Unable to sync user cache keys:", error);
    }
  }

  function syncSettingsKeys(settings) {
    try {
      const merged = { ...DEFAULT_SETTINGS, ...(settings || {}) };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      localStorage.setItem("financeTrackerCurrency", merged.currency);
      localStorage.setItem("financeTrackerDateFormat", merged.dateFormat);
    } catch (error) {
      console.warn("Unable to sync settings keys:", error);
    }
  }

  function getActiveContext(db, requireAuth = true) {
    const user =
      db.users.find((u) => Number(u.id) === Number(db.currentUserId)) || null;

    if (requireAuth && (!db.sessionActive || !user)) {
      throw createApiError(
        401,
        "Your session has expired. Please login again.",
      );
    }

    if (!user) {
      return { user: null, data: null };
    }

    const key = String(user.id);
    if (!db.userData[key]) {
      db.userData[key] = createEmptyUserData();
    }

    const data = db.userData[key];
    data.accounts = Array.isArray(data.accounts) ? data.accounts : [];
    data.transactions = Array.isArray(data.transactions)
      ? data.transactions
      : [];
    data.budgets = Array.isArray(data.budgets) ? data.budgets : [];
    data.savings = Array.isArray(data.savings) ? data.savings : [];
    data.recurring = Array.isArray(data.recurring) ? data.recurring : [];
    data.notifications = Array.isArray(data.notifications)
      ? data.notifications
      : [];
    data.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };

    return { user, data };
  }

  function nextEntityId(data) {
    const id = Number(data.nextId) || 1;
    data.nextId = id + 1;
    return id;
  }

  function createApiError(status, message, data = null) {
    const error = new Error(message);
    error.status = status;
    error.data = data;
    return error;
  }

  function parseBody(body) {
    if (body === undefined || body === null) return {};
    if (typeof body === "string") {
      try {
        return JSON.parse(body);
      } catch (e) {
        return {};
      }
    }
    return body;
  }

  function normalizeEndpoint(endpoint) {
    const raw = String(endpoint || "").trim();
    const [rawPath, queryString] = raw.split("?");
    let path = rawPath.startsWith("/") ? rawPath : "/" + rawPath;
    if (path.startsWith("/api/")) {
      path = path.slice(4);
    } else if (path === "/api") {
      path = "/";
    }
    return {
      path,
      query: new URLSearchParams(queryString || ""),
    };
  }

  /* =========================================================
     NOTIFICATION GENERATORS
     ========================================================= */

  function pushNotification(data, notification) {
    const dedupeKey = notification.dedupeKey || null;
    if (
      dedupeKey &&
      data.notifications.some((n) => n.dedupeKey === dedupeKey)
    ) {
      return;
    }

    data.notifications.unshift({
      id: nextEntityId(data),
      title: notification.title,
      message: notification.message,
      type: notification.type || "info",
      read: false,
      isRead: false,
      dedupeKey,
      createdAt: new Date().toISOString(),
    });

    if (data.notifications.length > 100) {
      data.notifications = data.notifications.slice(0, 100);
    }
  }

  function getStoredSettingsSafe(data) {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      }
    } catch (e) {
      // ignore
    }
    return { ...DEFAULT_SETTINGS, ...(data?.settings || {}) };
  }

  function computeBudgetPeriodRange(period) {
    const now = new Date();
    const normalized = String(period || "MONTHLY").toUpperCase();

    if (normalized === "WEEKLY") {
      const day = now.getDay();
      const diff = (day + 6) % 7;
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - diff,
      );
      const end = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + 6,
        23,
        59,
        59,
        999,
      );
      return { start, end };
    }

    if (normalized === "YEARLY") {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      return { start, end };
    }

    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    );
    return { start, end };
  }

  function calculateBudgetSpent(data, budget) {
    const cat = String(budget.category || "")
      .trim()
      .toLowerCase();
    const { start, end } = computeBudgetPeriodRange(budget.period);

    return data.transactions
      .filter((tx) => {
        const type = String(tx.type || "").toUpperCase();
        if (type !== "EXPENSE" && type !== "DEBIT") return false;
        const txCat = String(tx.categoryName || tx.category || "")
          .trim()
          .toLowerCase();
        if (txCat !== cat) return false;
        const d = new Date(tx.transactionDate || tx.createdAt);
        return !Number.isNaN(d.getTime()) && d >= start && d <= end;
      })
      .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  }

  function checkBudgetAlerts(data, category) {
    const settings = getStoredSettingsSafe(data);
    if (!settings.budgetAlerts || !category) return;

    const catLower = String(category).trim().toLowerCase();
    const monthKey = new Date().toISOString().slice(0, 7);

    data.budgets.forEach((budget) => {
      if (String(budget.category || "").trim().toLowerCase() !== catLower) {
        return;
      }
      const limit = Number(budget.amount) || 0;
      if (limit <= 0) return;
      const spent = calculateBudgetSpent(data, budget);
      const pct = (spent / limit) * 100;

      if (pct >= 100) {
        pushNotification(data, {
          title: `Budget exceeded: ${budget.name}`,
          message: `You have spent ${formatMoney(spent, settings.currency)} of your ${formatMoney(limit, settings.currency)} ${budget.category} budget.`,
          type: "danger",
          dedupeKey: `budget-100-${budget.id}-${monthKey}`,
        });
      } else if (pct >= 80) {
        pushNotification(data, {
          title: `Budget warning: ${budget.name}`,
          message: `You have used ${pct.toFixed(0)}% of your ${budget.category} budget (${formatMoney(spent, settings.currency)} / ${formatMoney(limit, settings.currency)}).`,
          type: "warning",
          dedupeKey: `budget-80-${budget.id}-${monthKey}`,
        });
      }
    });
  }

  function checkRecurringAlerts(data) {
    const settings = getStoredSettingsSafe(data);
    if (!settings.recurringAlerts) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const soon = new Date(today.getTime() + 3 * 86400000);

    data.recurring.forEach((item) => {
      if (!item.active) return;
      const dueStr = item.nextDate || item.startDate;
      if (!dueStr) return;
      const due = new Date(dueStr);
      if (Number.isNaN(due.getTime())) return;
      due.setHours(0, 0, 0, 0);

      if (due <= soon) {
        const isOverdue = due < today;
        const isToday = due.getTime() === today.getTime();
        const statusLabel = isOverdue
          ? "is overdue"
          : isToday
            ? "is due today"
            : `is due on ${formatAPIRequestDate(due)}`;
        pushNotification(data, {
          title: `Recurring reminder: ${item.name}`,
          message: `${item.name} (${formatMoney(item.amount, settings.currency)}) ${statusLabel}.`,
          type: isOverdue ? "warning" : "info",
          dedupeKey: `recurring-${item.id}-${dueStr}`,
        });
      }
    });
  }

  /* =========================================================
     ACCOUNT BALANCE SYNC
     ========================================================= */

  function adjustAccountBalance(data, accountId, type, amount, direction) {
    if (!accountId) return;
    const account = data.accounts.find(
      (a) => Number(a.id) === Number(accountId),
    );
    if (!account) return;

    const normalizedType = String(type || "").toUpperCase();
    const numericAmount = Math.abs(Number(amount) || 0);
    const sign =
      normalizedType === "INCOME" || normalizedType === "CREDIT" ? 1 : -1;

    account.balance =
      Math.round(
        ((Number(account.balance) || 0) + sign * direction * numericAmount) *
          100,
      ) / 100;
  }

  /* =========================================================
     LOCAL ROUTER
     ========================================================= */

  async function apiRequest(endpoint, options = {}) {
    const method = String(options.method || "GET").toUpperCase();
    const body = parseBody(options.body);
    const { path, query } = normalizeEndpoint(endpoint);

    const db = loadDB();

    /* -------------------- AUTH -------------------- */

    if (path === "/auth/setup-status" && method === "GET") {
      return {
        success: true,
        profileExists: db.users.length > 0,
      };
    }

    if ((path === "/auth/setup" || path === "/auth/register") && method === "POST") {
      const name = String(body.name || "").trim();
      const email = String(body.email || "")
        .trim()
        .toLowerCase();
      const password = String(body.password || "");

      if (!name || !email || password.length < 6) {
        throw createApiError(
          400,
          "Name, valid email, and password (min 6 chars) are required.",
        );
      }

      const duplicate = db.users.find(
        (u) => String(u.email || "").toLowerCase() === email,
      );
      if (duplicate) {
        throw createApiError(
          409,
          "An account with this email already exists. Please sign in.",
        );
      }

      const salt =
        Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const userId = db.nextUserId++;

      const newUser = {
        id: userId,
        name,
        email,
        phone: String(body.phone || "").trim(),
        occupation: String(body.occupation || "").trim(),
        username: String(body.username || "").trim(),
        bio: String(body.bio || "").trim(),
        passwordSalt: salt,
        passwordHash: hashPassword(password, salt),
        createdAt: new Date().toISOString(),
      };

      db.users.push(newUser);
      db.userData[String(userId)] = createEmptyUserData();

      pushNotification(db.userData[String(userId)], {
        title: "Welcome to Finance Tracker",
        message:
          "Your personal offline workspace is ready. Start by adding an account, then record transactions, budgets, and savings goals.",
        type: "success",
        dedupeKey: `welcome-${userId}`,
      });

      saveDB(db);
      const safeUser = sanitizeUser(newUser);

      return {
        success: true,
        message: "Account created successfully.",
        user: safeUser,
      };
    }

    if (path === "/auth/login" && method === "POST") {
      const email = String(body.email || "")
        .trim()
        .toLowerCase();
      const password = String(body.password || "");

      if (db.users.length === 0) {
        throw createApiError(
          401,
          "No profile found on this device yet. Please create an account first.",
        );
      }

      const user = db.users.find(
        (u) => String(u.email || "").toLowerCase() === email,
      );

      if (!user || hashPassword(password, user.passwordSalt) !== user.passwordHash) {
        throw createApiError(401, "Invalid email or password.");
      }

      db.currentUserId = user.id;
      db.sessionActive = true;
      const ctx = getActiveContext(db, false);
      if (ctx.data) {
        checkRecurringAlerts(ctx.data);
        syncSettingsKeys(ctx.data.settings);
      }
      saveDB(db);

      const safeUser = sanitizeUser(user);
      syncLegacyUserKeys(safeUser, true);

      return {
        success: true,
        message: "Login successful.",
        user: safeUser,
      };
    }

    if (path === "/auth/logout" && method === "POST") {
      db.sessionActive = false;
      saveDB(db);
      syncLegacyUserKeys(null, false);
      return { success: true, message: "Logged out." };
    }

    if (path === "/auth/me" && method === "GET") {
      const { user, data } = getActiveContext(db, true);
      checkRecurringAlerts(data);
      saveDB(db);
      const safeUser = sanitizeUser(user);
      syncLegacyUserKeys(safeUser, true);
      return {
        success: true,
        user: safeUser,
      };
    }

    if (path === "/auth/profile" && method === "PUT") {
      const { user } = getActiveContext(db, true);
      const newEmail = String(body.email || user.email)
        .trim()
        .toLowerCase();

      const emailTaken = db.users.find(
        (u) =>
          Number(u.id) !== Number(user.id) &&
          String(u.email || "").toLowerCase() === newEmail,
      );
      if (emailTaken) {
        throw createApiError(409, "That email is already in use.");
      }

      user.name = String(body.name ?? user.name).trim();
      user.email = newEmail;
      user.phone = String(body.phone ?? user.phone ?? "").trim();
      user.username = String(body.username ?? user.username ?? "").trim();
      user.bio = String(body.bio ?? user.bio ?? "").trim();
      if (body.occupation !== undefined) {
        user.occupation = String(body.occupation || "").trim();
      }

      saveDB(db);
      const safeUser = sanitizeUser(user);
      syncLegacyUserKeys(safeUser, true);

      return {
        success: true,
        message: "Profile updated successfully.",
        user: safeUser,
      };
    }

    if (path === "/auth/change-password" && method === "POST") {
      const { user } = getActiveContext(db, true);
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");

      if (hashPassword(currentPassword, user.passwordSalt) !== user.passwordHash) {
        throw createApiError(401, "Current password is incorrect.");
      }

      if (newPassword.length < 6) {
        throw createApiError(400, "New password must be at least 6 characters.");
      }

      const salt =
        Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      user.passwordSalt = salt;
      user.passwordHash = hashPassword(newPassword, salt);
      saveDB(db);

      return { success: true, message: "Password updated successfully." };
    }

    if (path === "/auth/dev-reset-password" && method === "POST") {
      const newPassword = String(body.newPassword || "");
      if (newPassword.length < 6) {
        throw createApiError(400, "New password must be at least 6 characters.");
      }
      const targetUser =
        db.users.find((u) => Number(u.id) === Number(db.currentUserId)) ||
        db.users[0];
      if (!targetUser) {
        throw createApiError(404, "No local user profile found.");
      }
      const salt =
        Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      targetUser.passwordSalt = salt;
      targetUser.passwordHash = hashPassword(newPassword, salt);
      saveDB(db);
      return { success: true, message: "Password reset successfully." };
    }

    /* -------------------- AUTHENTICATED ROUTES -------------------- */

    const { data } = getActiveContext(db, true);

    /* -------------------- ACCOUNTS -------------------- */

    if (path === "/accounts" && method === "GET") {
      return [...data.accounts];
    }

    if (path === "/accounts/active" && method === "GET") {
      return data.accounts.filter((a) => a.active !== false);
    }

    if (path.startsWith("/accounts/") && method === "GET") {
      const id = decodeURIComponent(path.slice("/accounts/".length));
      const account = data.accounts.find((a) => String(a.id) === id);
      if (!account) throw createApiError(404, "Account not found.");
      return { ...account };
    }

    if (path === "/accounts" && method === "POST") {
      const name = String(body.name || body.accountName || "").trim();
      if (!name) throw createApiError(400, "Account name is required.");
      const balance = Number(body.balance ?? body.openingBalance ?? 0) || 0;

      const account = {
        id: nextEntityId(data),
        name,
        type: String(body.type || body.accountType || "BANK").toUpperCase(),
        balance: Math.round(balance * 100) / 100,
        openingBalance: Math.round(balance * 100) / 100,
        description: String(body.description || "").trim(),
        active: true,
        createdAt: new Date().toISOString(),
      };

      data.accounts.push(account);
      saveDB(db);
      return { success: true, message: "Account created.", ...account };
    }

    if (path.startsWith("/accounts/") && method === "PUT") {
      const id = decodeURIComponent(path.slice("/accounts/".length));
      const account = data.accounts.find((a) => String(a.id) === id);
      if (!account) throw createApiError(404, "Account not found.");

      const name = String(
        body.name ?? body.accountName ?? account.name,
      ).trim();
      if (!name) throw createApiError(400, "Account name is required.");

      account.name = name;
      account.type = String(
        body.type ?? body.accountType ?? account.type,
      ).toUpperCase();
      if (body.balance !== undefined) {
        account.balance = Math.round((Number(body.balance) || 0) * 100) / 100;
      }
      if (body.description !== undefined) {
        account.description = String(body.description || "").trim();
      }
      account.updatedAt = new Date().toISOString();

      saveDB(db);
      return { success: true, message: "Account updated.", ...account };
    }

    if (path.startsWith("/accounts/") && method === "DELETE") {
      const id = decodeURIComponent(path.slice("/accounts/".length));
      const index = data.accounts.findIndex((a) => String(a.id) === id);
      if (index === -1) throw createApiError(404, "Account not found.");
      data.accounts.splice(index, 1);
      saveDB(db);
      return { success: true, message: "Account deleted." };
    }

    /* -------------------- CATEGORIES -------------------- */

    if (path === "/categories" && method === "GET") {
      const seen = new Set();
      const list = [];

      const addCat = (name, type = "EXPENSE") => {
        const clean = String(name || "").trim();
        if (!clean || seen.has(clean.toLowerCase())) return;
        seen.add(clean.toLowerCase());
        list.push({ id: clean, name: clean, type });
      };

      DEFAULT_CATEGORIES.forEach((c) => addCat(c.name, c.type));
      data.budgets.forEach((b) => addCat(b.category, "EXPENSE"));
      data.recurring.forEach((r) =>
        addCat(r.category, String(r.type || "EXPENSE").toUpperCase()),
      );
      data.transactions.forEach((t) =>
        addCat(
          t.categoryName || t.category,
          String(t.type || "EXPENSE").toUpperCase(),
        ),
      );

      return list;
    }

    /* -------------------- TRANSACTIONS -------------------- */

    if (path === "/transactions" && method === "GET") {
      const start = query.get("startDate");
      const end = query.get("endDate");
      let list = [...data.transactions];

      if (start) {
        const s = new Date(start);
        s.setHours(0, 0, 0, 0);
        list = list.filter((t) => new Date(t.transactionDate || t.createdAt) >= s);
      }
      if (end) {
        const e = new Date(end);
        e.setHours(23, 59, 59, 999);
        list = list.filter((t) => new Date(t.transactionDate || t.createdAt) <= e);
      }

      list.sort(
        (a, b) =>
          new Date(b.transactionDate || b.createdAt) -
          new Date(a.transactionDate || a.createdAt),
      );
      return list;
    }

    if (path.startsWith("/transactions/account/") && method === "GET") {
      const accountId = decodeURIComponent(
        path.slice("/transactions/account/".length),
      );
      return data.transactions.filter(
        (t) => String(t.accountId) === String(accountId),
      );
    }

    if (path.startsWith("/transactions/") && method === "GET") {
      const id = decodeURIComponent(path.slice("/transactions/".length));
      const tx = data.transactions.find((t) => String(t.id) === id);
      if (!tx) throw createApiError(404, "Transaction not found.");
      return { ...tx };
    }

    if (path === "/transactions" && method === "POST") {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw createApiError(400, "Amount must be greater than zero.");
      }
      const type = String(body.type || "EXPENSE").toUpperCase();
      const category = String(body.category || body.categoryId || "Other").trim();
      const accountId = body.accountId ? Number(body.accountId) : null;
      const account = data.accounts.find((a) => Number(a.id) === accountId);

      const tx = {
        id: nextEntityId(data),
        title: String(body.title || body.description || "Transaction").trim(),
        description: String(
          body.description || body.title || "Transaction",
        ).trim(),
        amount: Math.round(amount * 100) / 100,
        type,
        category,
        categoryId: category,
        categoryName: category,
        accountId,
        accountName: account ? account.name : "",
        transactionDate:
          formatAPIRequestDate(body.transactionDate) ||
          formatAPIRequestDate(new Date()),
        notes: body.notes ? String(body.notes).trim() : "",
        reference: body.reference ? String(body.reference).trim() : "",
        createdAt: new Date().toISOString(),
      };

      data.transactions.unshift(tx);
      adjustAccountBalance(data, accountId, type, tx.amount, 1);

      if (type === "EXPENSE") {
        checkBudgetAlerts(data, category);
      }

      saveDB(db);
      return { success: true, message: "Transaction created.", ...tx };
    }

    if (path.startsWith("/transactions/") && method === "PUT") {
      const id = decodeURIComponent(path.slice("/transactions/".length));
      const tx = data.transactions.find((t) => String(t.id) === id);
      if (!tx) throw createApiError(404, "Transaction not found.");

      const newAmount = Number(body.amount ?? tx.amount);
      if (!Number.isFinite(newAmount) || newAmount <= 0) {
        throw createApiError(400, "Amount must be greater than zero.");
      }

      // Reverse previous balance effect
      adjustAccountBalance(data, tx.accountId, tx.type, tx.amount, -1);

      const newType = String(body.type || tx.type).toUpperCase();
      const newAccountId =
        body.accountId !== undefined ? Number(body.accountId) : tx.accountId;
      const newAccount = data.accounts.find(
        (a) => Number(a.id) === Number(newAccountId),
      );
      const newCategory = String(
        body.category ?? body.categoryId ?? tx.category ?? "Other",
      ).trim();

      tx.title = String(body.title ?? body.description ?? tx.title).trim();
      tx.description = String(
        body.description ?? body.title ?? tx.description,
      ).trim();
      tx.amount = Math.round(newAmount * 100) / 100;
      tx.type = newType;
      tx.category = newCategory;
      tx.categoryId = newCategory;
      tx.categoryName = newCategory;
      tx.accountId = newAccountId;
      tx.accountName = newAccount ? newAccount.name : "";
      tx.transactionDate =
        formatAPIRequestDate(body.transactionDate) || tx.transactionDate;
      tx.notes = body.notes !== undefined ? String(body.notes || "").trim() : tx.notes;
      tx.reference =
        body.reference !== undefined
          ? String(body.reference || "").trim()
          : tx.reference;
      tx.updatedAt = new Date().toISOString();

      // Apply new balance effect
      adjustAccountBalance(data, tx.accountId, tx.type, tx.amount, 1);

      if (newType === "EXPENSE") {
        checkBudgetAlerts(data, newCategory);
      }

      saveDB(db);
      return { success: true, message: "Transaction updated.", ...tx };
    }

    if (path.startsWith("/transactions/") && method === "DELETE") {
      const id = decodeURIComponent(path.slice("/transactions/".length));
      const index = data.transactions.findIndex((t) => String(t.id) === id);
      if (index === -1) throw createApiError(404, "Transaction not found.");

      const [removed] = data.transactions.splice(index, 1);
      adjustAccountBalance(
        data,
        removed.accountId,
        removed.type,
        removed.amount,
        -1,
      );

      saveDB(db);
      return { success: true, message: "Transaction deleted." };
    }

    /* -------------------- BUDGETS -------------------- */

    if (path === "/budgets" && method === "GET") {
      return data.budgets.map((b) => ({
        ...b,
        spent: Math.round(calculateBudgetSpent(data, b) * 100) / 100,
      }));
    }

    if (path === "/budgets/active" && method === "GET") {
      return data.budgets
        .filter((b) => b.active !== false)
        .map((b) => ({
          ...b,
          spent: Math.round(calculateBudgetSpent(data, b) * 100) / 100,
        }));
    }

    if (path.startsWith("/budgets/") && path.endsWith("/summary") && method === "GET") {
      const id = decodeURIComponent(
        path.slice("/budgets/".length, -"/summary".length),
      );
      const budget = data.budgets.find((b) => String(b.id) === id);
      if (!budget) throw createApiError(404, "Budget not found.");
      const spent = Math.round(calculateBudgetSpent(data, budget) * 100) / 100;
      const limit = Number(budget.amount) || 0;
      return {
        ...budget,
        spent,
        remaining: Math.max(limit - spent, 0),
        percentage: limit > 0 ? Math.round((spent / limit) * 10000) / 100 : 0,
      };
    }

    if (path.startsWith("/budgets/") && method === "GET") {
      const id = decodeURIComponent(path.slice("/budgets/".length));
      const budget = data.budgets.find((b) => String(b.id) === id);
      if (!budget) throw createApiError(404, "Budget not found.");
      return {
        ...budget,
        spent: Math.round(calculateBudgetSpent(data, budget) * 100) / 100,
      };
    }

    if (path === "/budgets" && method === "POST") {
      const name = String(body.name || body.budgetName || "").trim();
      const category = String(body.category || "").trim();
      const amount = Number(body.amount ?? body.budgetAmount);
      if (!name || !category || !Number.isFinite(amount) || amount <= 0) {
        throw createApiError(400, "Valid budget name, category, and amount are required.");
      }

      const budget = {
        id: nextEntityId(data),
        name,
        category,
        period: String(body.period || body.budgetPeriod || "MONTHLY").toUpperCase(),
        amount: Math.round(amount * 100) / 100,
        description: String(body.description || "").trim(),
        active: true,
        createdAt: new Date().toISOString(),
      };

      data.budgets.push(budget);
      saveDB(db);
      return { success: true, message: "Budget created.", ...budget };
    }

    if (path.startsWith("/budgets/") && method === "PUT") {
      const id = decodeURIComponent(path.slice("/budgets/".length));
      const budget = data.budgets.find((b) => String(b.id) === id);
      if (!budget) throw createApiError(404, "Budget not found.");

      const amount = Number(body.amount ?? body.budgetAmount ?? budget.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw createApiError(400, "Budget amount must be greater than zero.");
      }

      budget.name = String(body.name ?? body.budgetName ?? budget.name).trim();
      budget.category = String(body.category ?? budget.category).trim();
      budget.period = String(
        body.period ?? body.budgetPeriod ?? budget.period,
      ).toUpperCase();
      budget.amount = Math.round(amount * 100) / 100;
      if (body.description !== undefined) {
        budget.description = String(body.description || "").trim();
      }
      budget.updatedAt = new Date().toISOString();

      saveDB(db);
      return { success: true, message: "Budget updated.", ...budget };
    }

    if (path.startsWith("/budgets/") && method === "DELETE") {
      const id = decodeURIComponent(path.slice("/budgets/".length));
      const index = data.budgets.findIndex((b) => String(b.id) === id);
      if (index === -1) throw createApiError(404, "Budget not found.");
      data.budgets.splice(index, 1);
      saveDB(db);
      return { success: true, message: "Budget deleted." };
    }

    /* -------------------- SAVINGS -------------------- */

    if (path === "/savings" && method === "GET") {
      return [...data.savings];
    }

    if (path === "/savings/active" && method === "GET") {
      return data.savings.filter(
        (g) => (Number(g.currentAmount) || 0) < (Number(g.targetAmount) || 0),
      );
    }

    if (path === "/savings/completed" && method === "GET") {
      return data.savings.filter(
        (g) => (Number(g.currentAmount) || 0) >= (Number(g.targetAmount) || 0),
      );
    }

    if (
      path.startsWith("/savings/") &&
      path.endsWith("/contribute") &&
      method === "POST"
    ) {
      const id = decodeURIComponent(
        path.slice("/savings/".length, -"/contribute".length),
      );
      const goal = data.savings.find((g) => String(g.id) === id);
      if (!goal) throw createApiError(404, "Savings goal not found.");

      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw createApiError(400, "Contribution amount must be positive.");
      }

      const target = Number(goal.targetAmount) || 0;
      const current = Number(goal.currentAmount) || 0;
      const updated = Math.min(Math.round((current + amount) * 100) / 100, target);
      goal.currentAmount = updated;
      goal.completed = updated >= target;
      goal.updatedAt = new Date().toISOString();

      if (goal.completed) {
        pushNotification(data, {
          title: `Goal reached: ${goal.name}!`,
          message: `Congratulations! You reached your savings target of ${formatMoney(target, getStoredSettingsSafe(data).currency)}.`,
          type: "success",
          dedupeKey: `savings-complete-${goal.id}`,
        });
      }

      saveDB(db);
      return {
        success: true,
        message: "Contribution added successfully.",
        ...goal,
      };
    }

    if (
      path.startsWith("/savings/") &&
      path.endsWith("/remove-contribution") &&
      method === "POST"
    ) {
      const id = decodeURIComponent(
        path.slice("/savings/".length, -"/remove-contribution".length),
      );
      const goal = data.savings.find((g) => String(g.id) === id);
      if (!goal) throw createApiError(404, "Savings goal not found.");

      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw createApiError(400, "Amount must be positive.");
      }

      goal.currentAmount = Math.max(
        Math.round(((Number(goal.currentAmount) || 0) - amount) * 100) / 100,
        0,
      );
      goal.completed = goal.currentAmount >= (Number(goal.targetAmount) || 0);
      goal.updatedAt = new Date().toISOString();

      saveDB(db);
      return { success: true, message: "Contribution removed.", ...goal };
    }

    if (
      path.startsWith("/savings/") &&
      path.endsWith("/summary") &&
      method === "GET"
    ) {
      const id = decodeURIComponent(
        path.slice("/savings/".length, -"/summary".length),
      );
      const goal = data.savings.find((g) => String(g.id) === id);
      if (!goal) throw createApiError(404, "Savings goal not found.");
      const target = Number(goal.targetAmount) || 0;
      const saved = Number(goal.currentAmount) || 0;
      return {
        ...goal,
        remaining: Math.max(target - saved, 0),
        percentage: target > 0 ? Math.round((saved / target) * 10000) / 100 : 0,
      };
    }

    if (path.startsWith("/savings/") && method === "GET") {
      const id = decodeURIComponent(path.slice("/savings/".length));
      const goal = data.savings.find((g) => String(g.id) === id);
      if (!goal) throw createApiError(404, "Savings goal not found.");
      return { ...goal };
    }

    if (path === "/savings" && method === "POST") {
      const name = String(body.name || "").trim();
      const targetAmount = Number(body.targetAmount);
      const currentAmount = Number(body.currentAmount || 0);

      if (!name || !Number.isFinite(targetAmount) || targetAmount <= 0) {
        throw createApiError(400, "Goal name and valid target amount are required.");
      }

      const goal = {
        id: nextEntityId(data),
        name,
        targetAmount: Math.round(targetAmount * 100) / 100,
        currentAmount: Math.round(Math.max(currentAmount, 0) * 100) / 100,
        targetDate: body.targetDate || null,
        description: body.description ? String(body.description).trim() : "",
        completed: currentAmount >= targetAmount,
        createdAt: new Date().toISOString(),
      };

      data.savings.push(goal);
      saveDB(db);
      return {
        success: true,
        message: "Savings goal created successfully.",
        ...goal,
      };
    }

    if (path.startsWith("/savings/") && method === "PUT") {
      const id = decodeURIComponent(path.slice("/savings/".length));
      const goal = data.savings.find((g) => String(g.id) === id);
      if (!goal) throw createApiError(404, "Savings goal not found.");

      const targetAmount = Number(body.targetAmount ?? goal.targetAmount);
      const currentAmount = Number(body.currentAmount ?? goal.currentAmount);

      goal.name = String(body.name ?? goal.name).trim();
      goal.targetAmount = Math.round(targetAmount * 100) / 100;
      goal.currentAmount = Math.round(Math.max(currentAmount, 0) * 100) / 100;
      goal.targetDate =
        body.targetDate !== undefined ? body.targetDate : goal.targetDate;
      goal.description =
        body.description !== undefined
          ? String(body.description || "").trim()
          : goal.description;
      goal.completed = goal.currentAmount >= goal.targetAmount;
      goal.updatedAt = new Date().toISOString();

      saveDB(db);
      return {
        success: true,
        message: "Savings goal updated successfully.",
        ...goal,
      };
    }

    if (path.startsWith("/savings/") && method === "DELETE") {
      const id = decodeURIComponent(path.slice("/savings/".length));
      const index = data.savings.findIndex((g) => String(g.id) === id);
      if (index === -1) throw createApiError(404, "Savings goal not found.");
      data.savings.splice(index, 1);
      saveDB(db);
      return {
        success: true,
        message: "Savings goal deleted successfully.",
      };
    }

    /* -------------------- RECURRING -------------------- */

    if (path === "/recurring" && method === "GET") {
      checkRecurringAlerts(data);
      saveDB(db);
      return [...data.recurring];
    }

    if (path === "/recurring" && method === "POST") {
      const name = String(body.name || body.title || "").trim();
      const amount = Number(body.amount);
      if (!name || !Number.isFinite(amount) || amount <= 0) {
        throw createApiError(400, "Valid name and positive amount are required.");
      }

      const active =
        body.active !== undefined
          ? Boolean(body.active)
          : body.isActive !== undefined
            ? Boolean(body.isActive)
            : true;

      const item = {
        id: nextEntityId(data),
        name,
        title: name,
        type: String(body.type || body.transactionType || "expense").toLowerCase(),
        category: String(body.category || "Other").trim(),
        amount: Math.round(amount * 100) / 100,
        frequency: String(body.frequency || "MONTHLY").toUpperCase(),
        nextDate: body.nextDate || body.startDate || formatAPIRequestDate(new Date()),
        startDate: body.startDate || body.nextDate || formatAPIRequestDate(new Date()),
        description: String(body.description || "").trim(),
        active,
        isActive: active,
        createdAt: new Date().toISOString(),
      };

      data.recurring.push(item);
      checkRecurringAlerts(data);
      saveDB(db);
      return { success: true, message: "Recurring transaction created.", ...item };
    }

    if (path.startsWith("/recurring/") && method === "PUT") {
      const id = decodeURIComponent(path.slice("/recurring/".length));
      const item = data.recurring.find((r) => String(r.id) === id);
      if (!item) throw createApiError(404, "Recurring transaction not found.");

      const name = String(body.name ?? body.title ?? item.name).trim();
      const active =
        body.active !== undefined
          ? Boolean(body.active)
          : body.isActive !== undefined
            ? Boolean(body.isActive)
            : item.active;

      item.name = name;
      item.title = name;
      item.type = String(body.type ?? body.transactionType ?? item.type).toLowerCase();
      item.category = String(body.category ?? item.category).trim();
      item.amount = Math.round((Number(body.amount ?? item.amount) || 0) * 100) / 100;
      item.frequency = String(body.frequency ?? item.frequency).toUpperCase();
      item.nextDate = body.nextDate ?? body.startDate ?? item.nextDate;
      item.startDate = body.startDate ?? body.nextDate ?? item.startDate;
      item.description =
        body.description !== undefined
          ? String(body.description || "").trim()
          : item.description;
      item.active = active;
      item.isActive = active;
      item.updatedAt = new Date().toISOString();

      saveDB(db);
      return { success: true, message: "Recurring transaction updated.", ...item };
    }

    if (path.startsWith("/recurring/") && method === "DELETE") {
      const id = decodeURIComponent(path.slice("/recurring/".length));
      const index = data.recurring.findIndex((r) => String(r.id) === id);
      if (index === -1) throw createApiError(404, "Recurring transaction not found.");
      data.recurring.splice(index, 1);
      saveDB(db);
      return { success: true, message: "Recurring transaction deleted." };
    }

    /* -------------------- NOTIFICATIONS -------------------- */

    if (path === "/notifications" && method === "GET") {
      checkRecurringAlerts(data);
      saveDB(db);
      return [...data.notifications];
    }

    if (path === "/notifications/read-all" && method === "PUT") {
      data.notifications.forEach((n) => {
        n.read = true;
        n.isRead = true;
      });
      saveDB(db);
      return { success: true, message: "All notifications marked as read." };
    }

    if (
      path.startsWith("/notifications/") &&
      path.endsWith("/read") &&
      method === "PUT"
    ) {
      const id = decodeURIComponent(
        path.slice("/notifications/".length, -"/read".length),
      );
      const item = data.notifications.find((n) => String(n.id) === id);
      if (item) {
        item.read = true;
        item.isRead = true;
        saveDB(db);
      }
      return { success: true };
    }

    /* -------------------- REPORTS -------------------- */

    if (path === "/reports/dashboard" && method === "GET") {
      let income = 0;
      let expense = 0;
      data.transactions.forEach((tx) => {
        const amt = Number(tx.amount) || 0;
        if (String(tx.type || "").toUpperCase() === "INCOME") income += amt;
        else expense += amt;
      });
      const totalBalance = data.accounts.reduce(
        (s, a) => s + (Number(a.balance) || 0),
        0,
      );
      return {
        totalBalance,
        totalIncome: income,
        totalExpense: expense,
        netSavings: income - expense,
        accountsCount: data.accounts.length,
        transactionsCount: data.transactions.length,
      };
    }

    if (path === "/reports/income-expense" && method === "GET") {
      const start = query.get("startDate");
      const end = query.get("endDate");
      let income = 0;
      let expense = 0;
      data.transactions.forEach((tx) => {
        const d = tx.transactionDate || "";
        if (start && d < start) return;
        if (end && d > end) return;
        const amt = Number(tx.amount) || 0;
        if (String(tx.type || "").toUpperCase() === "INCOME") income += amt;
        else expense += amt;
      });
      return { income, expense, net: income - expense };
    }

    if (path === "/reports/categories" && method === "GET") {
      const start = query.get("startDate");
      const end = query.get("endDate");
      const map = {};
      data.transactions.forEach((tx) => {
        if (String(tx.type || "").toUpperCase() !== "EXPENSE") return;
        const d = tx.transactionDate || "";
        if (start && d < start) return;
        if (end && d > end) return;
        const cat = tx.categoryName || tx.category || "Other";
        map[cat] = (map[cat] || 0) + (Number(tx.amount) || 0);
      });
      return Object.entries(map).map(([category, amount]) => ({
        category,
        amount,
      }));
    }

    if (path === "/reports/monthly" && method === "GET") {
      const year = query.get("year");
      const month = query.get("month");
      const prefix =
        year && month
          ? `${year}-${String(month).padStart(2, "0")}`
          : null;
      let income = 0;
      let expense = 0;
      data.transactions.forEach((tx) => {
        if (prefix && !String(tx.transactionDate || "").startsWith(prefix)) {
          return;
        }
        const amt = Number(tx.amount) || 0;
        if (String(tx.type || "").toUpperCase() === "INCOME") income += amt;
        else expense += amt;
      });
      return { income, expense, net: income - expense };
    }

    if (path.startsWith("/reports/account/") && method === "GET") {
      const accountId = decodeURIComponent(
        path.slice("/reports/account/".length),
      );
      const txs = data.transactions.filter(
        (t) => String(t.accountId) === String(accountId),
      );
      return { accountId, transactions: txs };
    }

    if (path === "/reports/budgets" && method === "GET") {
      return data.budgets.map((b) => ({
        ...b,
        spent: Math.round(calculateBudgetSpent(data, b) * 100) / 100,
      }));
    }

    if (path === "/reports/savings" && method === "GET") {
      return [...data.savings];
    }

    /* -------------------- SETTINGS -------------------- */

    if (path === "/settings" && method === "GET") {
      return getStoredSettingsSafe(data);
    }

    if (path === "/settings/initialize" && method === "POST") {
      data.settings = { ...DEFAULT_SETTINGS };
      syncSettingsKeys(data.settings);
      saveDB(db);
      return { success: true, settings: data.settings };
    }

    if (path === "/settings" && method === "PUT") {
      data.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}), ...body };
      syncSettingsKeys(data.settings);
      saveDB(db);
      return { success: true, settings: data.settings };
    }

    throw createApiError(404, `Endpoint not found: ${method} ${path}`);
  }

  /* =========================================================
     HTTP METHOD WRAPPERS
     ========================================================= */

  async function apiGet(endpoint) {
    return apiRequest(endpoint, { method: "GET" });
  }

  async function apiPost(endpoint, body = null) {
    return apiRequest(endpoint, { method: "POST", body });
  }

  async function apiPut(endpoint, body = null) {
    return apiRequest(endpoint, { method: "PUT", body });
  }

  async function apiDelete(endpoint) {
    return apiRequest(endpoint, { method: "DELETE" });
  }

  /* =========================================================
     DOMAIN APIS
     ========================================================= */

  const AuthAPI = {
    setupStatus() {
      return apiGet("/auth/setup-status");
    },
    setup(data) {
      return apiPost("/auth/setup", data);
    },
    register(data) {
      return apiPost("/auth/register", data);
    },
    login(email, password) {
      return apiPost("/auth/login", { email, password });
    },
    logout() {
      return apiPost("/auth/logout");
    },
    me() {
      return apiGet("/auth/me");
    },
    updateProfile(data) {
      return apiPut("/auth/profile", data);
    },
    changePassword(currentPassword, newPassword) {
      return apiPost("/auth/change-password", {
        currentPassword,
        newPassword,
      });
    },
    developmentResetPassword(newPassword) {
      return apiPost("/auth/dev-reset-password", { newPassword });
    },
  };

  const AccountsAPI = {
    getAll() {
      return apiGet("/accounts");
    },
    getActive() {
      return apiGet("/accounts/active");
    },
    getById(id) {
      return apiGet(`/accounts/${id}`);
    },
    create(data) {
      return apiPost("/accounts", data);
    },
    update(id, data) {
      return apiPut(`/accounts/${id}`, data);
    },
    delete(id) {
      return apiDelete(`/accounts/${id}`);
    },
  };

  const TransactionsAPI = {
    getAll() {
      return apiGet("/transactions");
    },
    getById(id) {
      return apiGet(`/transactions/${id}`);
    },
    getByAccount(accountId) {
      return apiGet(`/transactions/account/${accountId}`);
    },
    create(data) {
      return apiPost("/transactions", data);
    },
    update(id, data) {
      return apiPut(`/transactions/${id}`, data);
    },
    delete(id) {
      return apiDelete(`/transactions/${id}`);
    },
  };

  const BudgetsAPI = {
    getAll() {
      return apiGet("/budgets");
    },
    getActive() {
      return apiGet("/budgets/active");
    },
    getById(id) {
      return apiGet(`/budgets/${id}`);
    },
    create(data) {
      return apiPost("/budgets", data);
    },
    update(id, data) {
      return apiPut(`/budgets/${id}`, data);
    },
    getSummary(id) {
      return apiGet(`/budgets/${id}/summary`);
    },
    delete(id) {
      return apiDelete(`/budgets/${id}`);
    },
  };

  const SavingsAPI = {
    getAll() {
      return apiGet("/savings");
    },
    getActive() {
      return apiGet("/savings/active");
    },
    getCompleted() {
      return apiGet("/savings/completed");
    },
    getById(id) {
      return apiGet(`/savings/${id}`);
    },
    create(data) {
      return apiPost("/savings", data);
    },
    update(id, data) {
      return apiPut(`/savings/${id}`, data);
    },
    contribute(id, amount) {
      return apiPost(`/savings/${id}/contribute`, { amount });
    },
    removeContribution(id, amount) {
      return apiPost(`/savings/${id}/remove-contribution`, { amount });
    },
    getSummary(id) {
      return apiGet(`/savings/${id}/summary`);
    },
    delete(id) {
      return apiDelete(`/savings/${id}`);
    },
  };

  const ReportsAPI = {
    dashboard() {
      return apiGet("/reports/dashboard");
    },
    incomeExpense(startDate, endDate) {
      const params = new URLSearchParams({ startDate, endDate });
      return apiGet(`/reports/income-expense?${params.toString()}`);
    },
    categories(startDate, endDate) {
      const params = new URLSearchParams({ startDate, endDate });
      return apiGet(`/reports/categories?${params.toString()}`);
    },
    monthly(year, month) {
      const params = new URLSearchParams({ year, month });
      return apiGet(`/reports/monthly?${params.toString()}`);
    },
    account(accountId) {
      return apiGet(`/reports/account/${accountId}`);
    },
    budgets() {
      return apiGet("/reports/budgets");
    },
    savings() {
      return apiGet("/reports/savings");
    },
  };

  const SettingsAPI = {
    get() {
      return apiGet("/settings");
    },
    initialize() {
      return apiPost("/settings/initialize");
    },
    update(data) {
      return apiPut("/settings", data);
    },
  };

  const SessionManager = {
    async isLoggedIn() {
      try {
        const response = await AuthAPI.me();
        return !!(response && response.success && response.user);
      } catch (error) {
        return false;
      }
    },
    async getUser() {
      try {
        const response = await AuthAPI.me();
        if (response && response.success && response.user) {
          return response.user;
        }
        return null;
      } catch (error) {
        return null;
      }
    },
    async requireLogin() {
      const loggedIn = await this.isLoggedIn();
      if (!loggedIn) {
        window.location.href = "login.html";
        return false;
      }
      return true;
    },
    async logout() {
      try {
        await AuthAPI.logout();
      } catch (error) {
        console.error("Logout error:", error);
      } finally {
        syncLegacyUserKeys(null, false);
        sessionStorage.clear();
        window.location.replace("index.html");
      }
    },
  };

  /* =========================================================
     BACKUP & DATA MANAGEMENT
     ========================================================= */

  const BackupAPI = {
    exportData() {
      const db = loadDB();
      const { user, data } = getActiveContext(db, true);
      return {
        app: "Finance Tracker",
        exportedAt: new Date().toISOString(),
        version: 1,
        user: sanitizeUser(user),
        settings: getStoredSettingsSafe(data),
        data: {
          accounts: data.accounts,
          transactions: data.transactions,
          budgets: data.budgets,
          savings: data.savings,
          recurring: data.recurring,
          notifications: data.notifications,
        },
      };
    },

    importData(payload) {
      if (!payload || typeof payload !== "object" || !payload.data) {
        throw new Error("Invalid Finance Tracker backup file.");
      }

      const db = loadDB();
      const { data } = getActiveContext(db, true);
      const src = payload.data;

      data.accounts = Array.isArray(src.accounts) ? src.accounts : [];
      data.transactions = Array.isArray(src.transactions)
        ? src.transactions
        : [];
      data.budgets = Array.isArray(src.budgets) ? src.budgets : [];
      data.savings = Array.isArray(src.savings) ? src.savings : [];
      data.recurring = Array.isArray(src.recurring) ? src.recurring : [];
      data.notifications = Array.isArray(src.notifications)
        ? src.notifications
        : [];

      const maxId = [
        ...data.accounts,
        ...data.transactions,
        ...data.budgets,
        ...data.savings,
        ...data.recurring,
        ...data.notifications,
      ].reduce((max, item) => Math.max(max, Number(item?.id) || 0), 0);
      data.nextId = maxId + 1;

      if (payload.settings && typeof payload.settings === "object") {
        data.settings = { ...DEFAULT_SETTINGS, ...payload.settings };
        syncSettingsKeys(data.settings);
      }

      saveDB(db);
      return { success: true };
    },

    resetFinancialData() {
      const db = loadDB();
      const { user, data } = getActiveContext(db, true);
      const preservedSettings = getStoredSettingsSafe(data);
      const fresh = createEmptyUserData();
      fresh.settings = preservedSettings;
      db.userData[String(user.id)] = fresh;
      saveDB(db);
      return { success: true };
    },

    resetAll() {
      localStorage.removeItem(DB_KEY);
      localStorage.removeItem(SETTINGS_KEY);
      localStorage.removeItem("financeTrackerCurrency");
      localStorage.removeItem("financeTrackerDateFormat");
      localStorage.removeItem("financeTrackerRememberedEmail");
      syncLegacyUserKeys(null, false);
      sessionStorage.clear();
      return { success: true };
    },
  };

  /* =========================================================
     GLOBAL HELPERS (FORMATTING, USER, ERRORS)
     ========================================================= */

  function getAPIErrorMessage(error) {
    if (error && error.message) {
      return error.message;
    }
    return "Something went wrong. Please try again.";
  }

  function formatAPIRequestDate(date) {
    if (!date) return "";
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return date;
    }
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getSettings() {
    return getStoredSettingsSafe(null);
  }

  function getCurrencySymbol(currency) {
    const code = currency || getSettings().currency || "INR";
    const symbols = {
      INR: "₹",
      USD: "$",
      EUR: "€",
      GBP: "£",
      JPY: "¥",
      AUD: "A$",
      CAD: "C$",
      SGD: "S$",
    };
    return symbols[code] || code || "₹";
  }

  function getCurrencyLocale(currency) {
    const locales = {
      INR: "en-IN",
      USD: "en-US",
      EUR: "de-DE",
      GBP: "en-GB",
    };
    return locales[currency] || "en-IN";
  }

  function formatMoney(amount, currency) {
    const code = currency || getSettings().currency || "INR";
    const numericAmount = Number(amount) || 0;
    return (
      getCurrencySymbol(code) +
      numericAmount.toLocaleString(getCurrencyLocale(code), {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function formatCurrency(amount, currency) {
    const code = currency || getSettings().currency || "INR";
    return new Intl.NumberFormat(getCurrencyLocale(code), {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(amount) || 0);
  }

  function formatDisplayDate(value) {
    if (!value) return "-";
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);

    const fmt = getSettings().dateFormat || "DD/MM/YYYY";
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();

    if (fmt === "YYYY-MM-DD") return `${year}-${month}-${day}`;
    if (fmt === "MM/DD/YYYY") return `${month}/${day}/${year}`;
    return `${day}/${month}/${year}`;
  }

  async function getCurrentUser() {
    return AuthAPI.me();
  }

  async function logoutUser() {
    return SessionManager.logout();
  }

  /* =========================================================
     EXPORT GLOBALS
     ========================================================= */

  global.apiRequest = apiRequest;
  global.apiGet = apiGet;
  global.apiPost = apiPost;
  global.apiPut = apiPut;
  global.apiDelete = apiDelete;
  global.getCurrentUser = getCurrentUser;
  global.logoutUser = logoutUser;
  global.getAPIErrorMessage = getAPIErrorMessage;
  global.formatAPIRequestDate = formatAPIRequestDate;
  global.getCurrencySymbol = getCurrencySymbol;
  global.formatMoney = formatMoney;

  global.AuthAPI = AuthAPI;
  global.AccountsAPI = AccountsAPI;
  global.TransactionsAPI = TransactionsAPI;
  global.BudgetsAPI = BudgetsAPI;
  global.SavingsAPI = SavingsAPI;
  global.ReportsAPI = ReportsAPI;
  global.SettingsAPI = SettingsAPI;
  global.SessionManager = SessionManager;

  global.FinanceAPI = {
    mode: "local",
    request: apiRequest,
    get: apiGet,
    post: apiPost,
    put: apiPut,
    delete: apiDelete,
    auth: AuthAPI,
    accounts: AccountsAPI,
    transactions: TransactionsAPI,
    budgets: BudgetsAPI,
    savings: SavingsAPI,
    reports: ReportsAPI,
    settings: SettingsAPI,
    session: SessionManager,
    backup: BackupAPI,
    errorMessage: getAPIErrorMessage,
    formatDate: formatAPIRequestDate,
    getSettings,
    currencySymbol: getCurrencySymbol,
    formatMoney,
    formatCurrency,
    formatDisplayDate,
  };

  /* =========================================================
     PWA SERVICE WORKER & INSTALL PROMPT
     ========================================================= */

  let deferredInstallPrompt = null;

  function initPWA() {
    if (typeof document === "undefined" || typeof navigator === "undefined") {
      return;
    }

    if (
      "serviceWorker" in navigator &&
      (global.location?.protocol === "https:" ||
        global.location?.hostname === "localhost" ||
        global.location?.hostname === "127.0.0.1")
    ) {
      global.addEventListener("load", () => {
        navigator.serviceWorker
          .register("./service-worker.js")
          .catch((error) => {
            console.warn("Service Worker registration skipped:", error);
          });
      });
    }

    global.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      showInstallBanner();
    });

    global.addEventListener("appinstalled", () => {
      deferredInstallPrompt = null;
      const banner = document.getElementById("pwaInstallBanner");
      if (banner) banner.remove();
    });
  }

  function showInstallBanner() {
    if (typeof document === "undefined" || !document.body) return;
    if (document.getElementById("pwaInstallBanner")) return;
    try {
      if (localStorage.getItem("financeTrackerInstallDismissed") === "1") {
        return;
      }
    } catch (e) {
      // ignore
    }

    const banner = document.createElement("div");
    banner.id = "pwaInstallBanner";
    banner.style.cssText =
      "position:fixed;bottom:16px;right:16px;left:16px;max-width:400px;margin-left:auto;" +
      "z-index:9999;background:#0f172a;color:#ffffff;padding:12px 14px;border-radius:12px;" +
      "box-shadow:0 12px 30px rgba(15,23,42,0.28);display:flex;align-items:center;" +
      "justify-content:space-between;gap:12px;font-family:Inter,system-ui,sans-serif;";

    banner.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
      '<span style="width:34px;height:34px;border-radius:8px;background:#16a34a;display:grid;place-items:center;flex-shrink:0;">' +
      '<i class="fa-solid fa-mobile-screen-button"></i></span>' +
      '<div style="min-width:0;">' +
      '<strong style="display:block;font-size:13px;">Install Finance Tracker</strong>' +
      '<span style="display:block;font-size:11px;color:#cbd5e1;">Use offline as a mobile app</span>' +
      "</div></div>" +
      '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
      '<button id="pwaInstallBtn" type="button" style="background:#16a34a;color:#fff;border:0;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:700;cursor:pointer;">Install</button>' +
      '<button id="pwaDismissBtn" type="button" aria-label="Dismiss" style="background:transparent;color:#94a3b8;border:0;padding:6px;font-size:14px;cursor:pointer;">&times;</button>' +
      "</div>";

    document.body.appendChild(banner);

    document.getElementById("pwaInstallBtn")?.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      banner.remove();
    });

    document.getElementById("pwaDismissBtn")?.addEventListener("click", () => {
      try {
        localStorage.setItem("financeTrackerInstallDismissed", "1");
      } catch (e) {
        // ignore
      }
      banner.remove();
    });
  }

  async function installApp() {
    if (!deferredInstallPrompt) return false;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    return choice?.outcome === "accepted";
  }

  global.FinanceAPI.installApp = installApp;
  initPWA();

  console.log("Finance Tracker Local Engine ready (offline/personal mode).");
})(window);
