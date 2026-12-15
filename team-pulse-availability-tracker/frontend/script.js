/**
 * TEAM PULSE Frontend Controller
 * Configure API_BASE_URL below for your deployed Render backend URL.
 * During local development, http://127.0.0.1:5000 is used automatically.
 */
const isLocalHost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "" ||
  window.location.protocol === "file:";

const API_BASE_URL = isLocalHost
  ? "http://127.0.0.1:5000"
  : "https://team-pulse-backend.onrender.com";

const REQUEST_TIMEOUT_MS = 10000;

function safeGetTheme() {
  try {
    return window.localStorage.getItem("team-pulse-theme");
  } catch {
    return null;
  }
}

function safeSetTheme(theme) {
  try {
    window.localStorage.setItem("team-pulse-theme", theme);
  } catch {
    // Ignore storage restriction errors
  }
}

const state = {
  members: [],
  searchQuery: "",
  filterStatus: "all", // 'all' | 'available' | 'unavailable'
  pendingIds: new Set(),
  isLoading: true,
};

const dom = {
  totalCount: document.getElementById("total-count"),
  availableCount: document.getElementById("available-count"),
  unavailableCount: document.getElementById("unavailable-count"),
  membersGrid: document.getElementById("members-grid"),
  resultsMeta: document.getElementById("results-meta"),
  searchInput: document.getElementById("search-input"),
  filterButtons: document.querySelectorAll(".filter-btn"),
  emptyState: document.getElementById("empty-state"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),
  errorBanner: document.getElementById("error-banner"),
  errorBannerText: document.getElementById("error-banner-text"),
  retryBtn: document.getElementById("retry-btn"),
  refreshBtn: document.getElementById("refresh-btn"),
  themeToggle: document.getElementById("theme-toggle"),
  themeLabel: document.getElementById("theme-label"),
  iconSun: document.getElementById("icon-sun"),
  iconMoon: document.getElementById("icon-moon"),
  mobileMenuBtn: document.getElementById("mobile-menu-btn"),
  mobileNav: document.getElementById("mobile-nav"),
  toastContainer: document.getElementById("toast-container"),
};

function initTheme() {
  const savedTheme = safeGetTheme();
  let prefersDark = false;
  try {
    prefersDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    prefersDark = false;
  }
  const isDark = savedTheme ? savedTheme === "dark" : prefersDark;
  applyTheme(isDark);
}

function applyTheme(isDark) {
  document.documentElement.classList.toggle("dark", isDark);
  dom.themeToggle.setAttribute("aria-pressed", String(isDark));
  dom.themeLabel.textContent = isDark ? "Light Mode" : "Dark Mode";
  dom.iconSun.classList.toggle("hidden", !isDark);
  dom.iconMoon.classList.toggle("hidden", isDark);
}

function toggleTheme() {
  const isCurrentlyDark = document.documentElement.classList.contains("dark");
  const nextDark = !isCurrentlyDark;
  applyTheme(nextDark);
  safeSetTheme(nextDark ? "dark" : "light");
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "toast-error" : "toast-success"}`;

  const textSpan = document.createElement("span");
  textSpan.textContent = message;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => toast.remove());

  toast.appendChild(textSpan);
  toast.appendChild(closeBtn);
  dom.toastContainer.appendChild(toast);

  window.setTimeout(() => {
    if (toast.isConnected) {
      toast.remove();
    }
  }, 4500);
}

function getInitials(name) {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function updateSummaryCounts() {
  const total = state.members.length;
  const available = state.members.filter((m) => m.available === true).length;
  const unavailable = total - available;

  dom.totalCount.textContent = String(total);
  dom.availableCount.textContent = String(available);
  dom.unavailableCount.textContent = String(unavailable);
}

function getFilteredMembers() {
  const query = state.searchQuery.trim().toLowerCase();
  return state.members.filter((member) => {
    const matchesSearch =
      query === "" || member.name.toLowerCase().includes(query);
    if (!matchesSearch) {
      return false;
    }
    if (state.filterStatus === "available") {
      return member.available === true;
    }
    if (state.filterStatus === "unavailable") {
      return member.available === false;
    }
    return true;
  });
}

function renderSkeletons() {
  dom.membersGrid.innerHTML = "";
  for (let i = 0; i < 8; i += 1) {
    const card = document.createElement("div");
    card.className = "skeleton-card";
    card.innerHTML = `
      <div class="skeleton-line" style="width: 65%;"></div>
      <div class="skeleton-line" style="width: 45%;"></div>
      <div class="skeleton-line" style="width: 100%; height: 24px;"></div>
    `;
    dom.membersGrid.appendChild(card);
  }
}

function createStatusIcon(isAvailable) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  if (isAvailable) {
    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "10");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "m9 12 2 2 4-4");
    svg.appendChild(circle);
    svg.appendChild(path);
  } else {
    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "10");
    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", "8");
    line.setAttribute("x2", "16");
    line.setAttribute("y1", "12");
    line.setAttribute("y2", "12");
    svg.appendChild(circle);
    svg.appendChild(line);
  }

  return svg;
}

function renderMembers() {
  if (state.isLoading) {
    renderSkeletons();
    return;
  }

  const filtered = getFilteredMembers();
  dom.membersGrid.innerHTML = "";

  if (state.members.length === 0) {
    dom.resultsMeta.textContent = "0 members loaded";
    dom.emptyState.classList.add("hidden");
    return;
  }

  dom.resultsMeta.textContent = `Showing ${filtered.length} of ${state.members.length} team members`;

  if (filtered.length === 0) {
    dom.emptyState.classList.remove("hidden");
    return;
  }

  dom.emptyState.classList.add("hidden");

  for (const member of filtered) {
    const isAvailable = member.available === true;
    const isPending = state.pendingIds.has(member.id);

    const card = document.createElement("article");
    card.className = `member-card ${isAvailable ? "is-available" : "is-unavailable"}`;
    card.dataset.memberId = String(member.id);

    const top = document.createElement("div");
    top.className = "member-card-top";

    const avatar = document.createElement("div");
    avatar.className = "member-avatar";
    avatar.textContent = getInitials(member.name);

    const info = document.createElement("div");
    info.className = "member-info";

    const nameEl = document.createElement("h3");
    nameEl.className = "member-name";
    nameEl.textContent = member.name;

    const roleEl = document.createElement("p");
    roleEl.className = "member-role";
    roleEl.textContent = member.role;

    info.appendChild(nameEl);
    info.appendChild(roleEl);
    top.appendChild(avatar);
    top.appendChild(info);

    const bottom = document.createElement("div");
    bottom.className = "member-card-bottom";

    const statusWrap = document.createElement("div");
    statusWrap.className = "status-indicator";
    statusWrap.appendChild(createStatusIcon(isAvailable));

    const statusText = document.createElement("span");
    statusText.textContent = isAvailable ? "Available" : "Not Available";
    statusWrap.appendChild(statusText);

    if (isPending) {
      const savingEl = document.createElement("span");
      savingEl.className = "status-saving";
      savingEl.textContent = "Saving...";
      statusWrap.appendChild(savingEl);
    }

    const switchLabel = document.createElement("label");
    switchLabel.className = "switch";
    switchLabel.setAttribute(
      "aria-label",
      `Toggle availability for ${member.name}`
    );

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = isAvailable;
    checkbox.disabled = isPending;
    checkbox.setAttribute("role", "switch");
    checkbox.setAttribute("aria-checked", String(isAvailable));
    checkbox.addEventListener("change", (event) => {
      handleAvailabilityToggle(member.id, event.currentTarget);
    });

    const track = document.createElement("span");
    track.className = "switch-track";
    const thumb = document.createElement("span");
    thumb.className = "switch-thumb";
    track.appendChild(thumb);

    switchLabel.appendChild(checkbox);
    switchLabel.appendChild(track);

    bottom.appendChild(statusWrap);
    bottom.appendChild(switchLabel);

    card.appendChild(top);
    card.appendChild(bottom);
    dom.membersGrid.appendChild(card);
  }
}

/**
 * Critical server-confirmed toggle flow:
 * 1. Prevent concurrent requests for the same member.
 * 2. Capture the original availability value.
 * 3. Keep the UI card color, status text, and summary counts UNCHANGED while waiting.
 * 4. Send PATCH /members/<id> and wait for server confirmation.
 * 5. Update card color, status text, and summary counts ONLY after 200 OK confirmation.
 * 6. On failure, restore the toggle to its original position and display an error notification.
 */
async function handleAvailabilityToggle(memberId, checkboxEl) {
  const memberIndex = state.members.findIndex((m) => m.id === memberId);
  if (memberIndex === -1) {
    return;
  }

  const member = state.members[memberIndex];
  const originalAvailable = member.available === true;

  if (state.pendingIds.has(memberId)) {
    checkboxEl.checked = originalAvailable;
    return;
  }

  const nextAvailable = Boolean(checkboxEl.checked);
  // Revert visual checkbox to original state until server confirms
  checkboxEl.checked = originalAvailable;
  checkboxEl.disabled = true;
  state.pendingIds.add(memberId);
  renderMembers();

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/members/${memberId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ available: nextAvailable }),
      signal: controller.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || !payload || !payload.member || typeof payload.member.available !== "boolean") {
      const errorMessage =
        (payload && payload.error) ||
        `Server returned HTTP ${response.status}.`;
      throw new Error(errorMessage);
    }

    // Confirmed by server: update authoritative state, card, and counters
    state.members[memberIndex] = payload.member;
    state.pendingIds.delete(memberId);
    updateSummaryCounts();
    renderMembers();

    showToast(
      `${payload.member.name} is now ${
        payload.member.available ? "Available" : "Not Available"
      }.`,
      "success"
    );
  } catch (error) {
    // Rollback on failure: keep original state, card color, status, and counts
    state.pendingIds.delete(memberId);
    state.members[memberIndex] = {
      ...member,
      available: originalAvailable,
    };
    updateSummaryCounts();
    renderMembers();

    const reason =
      error instanceof DOMException && error.name === "AbortError"
        ? "Request timed out"
        : error instanceof Error
          ? error.message
          : "Network error";

    showToast(
      `Failed to update ${member.name}: ${reason}. Original status restored.`,
      "error"
    );
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function fetchMembers() {
  state.isLoading = true;
  dom.errorBanner.classList.add("hidden");
  dom.refreshBtn.classList.add("spinning");
  renderMembers();

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/members`, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || !payload || !Array.isArray(payload.members)) {
      const msg =
        (payload && payload.error) ||
        `Unable to load team members (HTTP ${response.status}).`;
      throw new Error(msg);
    }

    state.members = payload.members;
    state.isLoading = false;
    updateSummaryCounts();
    renderMembers();
  } catch (error) {
    state.isLoading = false;
    const reason =
      error instanceof DOMException && error.name === "AbortError"
        ? "Request timed out"
        : error instanceof Error
          ? error.message
          : "Network error";
    dom.errorBannerText.textContent = `Could not connect to TEAM PULSE backend (${reason}).`;
    dom.errorBanner.classList.remove("hidden");
    updateSummaryCounts();
    renderMembers();
  } finally {
    window.clearTimeout(timeoutId);
    dom.refreshBtn.classList.remove("spinning");
  }
}

function bindEvents() {
  dom.themeToggle.addEventListener("click", toggleTheme);

  dom.mobileMenuBtn.addEventListener("click", () => {
    const isHidden = dom.mobileNav.classList.toggle("hidden");
    dom.mobileMenuBtn.setAttribute("aria-expanded", String(!isHidden));
  });

  dom.mobileNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      dom.mobileNav.classList.add("hidden");
      dom.mobileMenuBtn.setAttribute("aria-expanded", "false");
    });
  });

  dom.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    renderMembers();
  });

  dom.filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      dom.filterButtons.forEach((btn) => btn.classList.remove("active"));
      button.classList.add("active");
      state.filterStatus = button.dataset.filter || "all";
      renderMembers();
    });
  });

  dom.resetFiltersBtn.addEventListener("click", () => {
    state.searchQuery = "";
    state.filterStatus = "all";
    dom.searchInput.value = "";
    dom.filterButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === "all");
    });
    renderMembers();
  });

  dom.retryBtn.addEventListener("click", fetchMembers);
  dom.refreshBtn.addEventListener("click", fetchMembers);
}

initTheme();
bindEvents();
fetchMembers();
