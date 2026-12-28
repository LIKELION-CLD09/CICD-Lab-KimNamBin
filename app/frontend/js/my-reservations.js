const API_BASE_URL = "http://localhost:8080";

let resourceMap = new Map();
let allMyReservations = [];

let historyState = {
    status: "",
    resourceType: "",
    startDate: "",
    endDate: "",
    sort: "id,desc",
    page: 0,
    size: 10
};

const ACTIVE_STATUSES = ["CONFIRMED", "PENDING", "IN_USE"];
const CANCEL_STATUSES = ["CANCELLED", "CANCELED"];
const HISTORY_STATUSES = ["COMPLETED", "REJECTED", ...CANCEL_STATUSES];

const STATUS_META = {
    CONFIRMED: { label: "예약 확정", muted: false },
    PENDING: { label: "승인 대기", muted: false },
    IN_USE: { label: "이용중", muted: false },
    COMPLETED: { label: "이용 완료", muted: true },
    REJECTED: { label: "승인 반려", muted: true },
    CANCELLED: { label: "예약 취소", muted: true },
    CANCELED: { label: "예약 취소", muted: true }
};

document.addEventListener("DOMContentLoaded", async () => {
    const allowed = await initUserProfile();
    if (!allowed) return;

    bindEvents();

    await loadResourcesMap();
    await loadAndRenderAll();
});

async function initUserProfile() {
    const raw = sessionStorage.getItem("currentUser");
    if (!raw) {
        window.location.href = "index.html";
        return false;
    }

    let cachedUser = {};
    try {
        cachedUser = unwrapUserPayload(JSON.parse(raw));
    } catch {
        window.location.href = "index.html";
        return false;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/api/users/me`, {
            method: "GET",
            credentials: "include"
        });

        if (res.status === 401 || res.status === 403) {
            handleSessionExpired();
            return false;
        }

        if (res.ok) {
            const me = unwrapUserPayload(await res.json());
            const merged = { ...cachedUser, ...me };
            sessionStorage.setItem("currentUser", JSON.stringify(merged));
            return applyUserChipUI(merged);
        }
    } catch {
        // 캐시 정보로 폴백
    }

    return applyUserChipUI(cachedUser);
}

function unwrapUserPayload(payload) {
    if (!payload || typeof payload !== "object") return {};
    if (payload.data && typeof payload.data === "object") return payload.data;
    if (payload.result && typeof payload.result === "object") return payload.result;
    if (payload.user && typeof payload.user === "object") return payload.user;
    return payload;
}

function applyUserChipUI(user) {
    const role = String(user.role || "").toUpperCase();
    const isAdmin = role.includes("ADMIN") || user.loginId === "admin";
    if (isAdmin) {
        window.location.href = "admin.html";
        return false;
    }

    const displayName = user.name || user.userName || user.realName || user.loginId || "사용자";
    const displayDept = user.department || user.dept || user.team || "부서 미지정";

    document.getElementById("userName").textContent = displayName;
    document.getElementById("userDept").textContent = displayDept;
    document.getElementById("userAvatar").textContent = displayName.charAt(0).toUpperCase();
    return true;
}

function bindEvents() {
    document.getElementById("logoutBtn").addEventListener("click", handleLogout);

    document.getElementById("userProfileChip").addEventListener("click", () => {
        window.location.href = "profile.html";
    });

    document.querySelectorAll(".segment-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".segment-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            historyState.status = btn.dataset.status;
            historyState.page = 0;
            renderHistorySection();
        });
    });

    document.getElementById("filterResourceType").addEventListener("change", (e) => {
        historyState.resourceType = e.target.value;
        historyState.page = 0;
        renderHistorySection();
    });

    document.getElementById("filterStartDate").addEventListener("change", (e) => {
        historyState.startDate = e.target.value;
        historyState.page = 0;
        renderHistorySection();
    });

    document.getElementById("filterEndDate").addEventListener("change", (e) => {
        historyState.endDate = e.target.value;
        historyState.page = 0;
        renderHistorySection();
    });

    document.getElementById("sortOrder").addEventListener("change", (e) => {
        historyState.sort = e.target.value;
        historyState.page = 0;
        renderHistorySection();
    });

    document.getElementById("resetFilterBtn").addEventListener("click", () => {
        historyState = {
            status: "",
            resourceType: "",
            startDate: "",
            endDate: "",
            sort: "id,desc",
            page: 0,
            size: 10
        };
        document.querySelectorAll(".segment-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.status === "");
        });
        document.getElementById("filterResourceType").value = "";
        document.getElementById("filterStartDate").value = "";
        document.getElementById("filterEndDate").value = "";
        document.getElementById("sortOrder").value = "id,desc";
        renderHistorySection();
    });

    document.getElementById("closeDetailModalBtn").addEventListener("click", closeDetailModal);
    document.getElementById("footerCloseBtn").addEventListener("click", closeDetailModal);
    document.getElementById("detailModal").addEventListener("click", (e) => {
        if (e.target.id === "detailModal") closeDetailModal();
    });
}

async function loadResourcesMap() {
    try {
        const res = await fetch(`${API_BASE_URL}/api/resources`, { credentials: "include" });
        if (!res.ok) return;

        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.content || []);
        list.forEach((r) => resourceMap.set(Number(r.id), r));
    } catch {
        // 무시
    }
}

async function loadAndRenderAll() {
    try {
        const res = await fetch(`${API_BASE_URL}/api/reservations/my?page=0&size=500&sort=id,desc`, {
            credentials: "include"
        });

        if (res.status === 401 || res.status === 403) {
            handleSessionExpired();
            return;
        }

        const data = await res.json();
        const rawList = Array.isArray(data) ? data : (data.content || []);

        allMyReservations = rawList.filter((r) =>
            ACTIVE_STATUSES.includes(r.status) || HISTORY_STATUSES.includes(r.status)
        );

        renderSummaryCards();
        renderActiveSection();
        renderHistorySection();
    } catch {
        showToast("예약 내역을 불러오지 못했습니다.", "error");
    }
}

function renderSummaryCards() {
    const confirmedCount = allMyReservations.filter((r) => ["CONFIRMED", "IN_USE"].includes(r.status)).length;
    const pendingCount = allMyReservations.filter((r) => r.status === "PENDING").length;

    document.getElementById("statConfirmedCount").textContent = confirmedCount;
    document.getElementById("statPendingCount").textContent = pendingCount;
    document.getElementById("statTotalCount").textContent = allMyReservations.length;
}

function renderActiveSection() {
    const listEl = document.getElementById("activeReservationList");
    const emptyEl = document.getElementById("activeEmptyState");
    const badgeEl = document.getElementById("activeCountBadge");

    const activeItems = allMyReservations
        .filter((r) => ACTIVE_STATUSES.includes(r.status))
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

    badgeEl.textContent = `${activeItems.length}건`;

    if (activeItems.length === 0) {
        listEl.innerHTML = "";
        emptyEl.classList.remove("hidden");
        return;
    }

    emptyEl.classList.add("hidden");
    listEl.innerHTML = activeItems.map((r) => buildReservationCardHtml(r, true)).join("");
    bindCardActionButtons(listEl);
}

function renderHistorySection() {
    const listEl = document.getElementById("reservationList");
    const emptyEl = document.getElementById("emptyState");
    const paginationEl = document.getElementById("pagination");

    let filtered = allMyReservations.filter((r) => HISTORY_STATUSES.includes(r.status));

    if (historyState.status) {
        if (CANCEL_STATUSES.includes(historyState.status)) {
            filtered = filtered.filter((r) => CANCEL_STATUSES.includes(r.status));
        } else {
            filtered = filtered.filter((r) => r.status === historyState.status);
        }
    }

    if (historyState.resourceType) {
        filtered = filtered.filter((r) => {
            const resInfo = resourceMap.get(Number(r.resourceId)) || {};
            const type = r.resourceType || resInfo.type;
            return type === historyState.resourceType;
        });
    }

    if (historyState.startDate) {
        const from = new Date(`${historyState.startDate}T00:00:00`);
        filtered = filtered.filter((r) => new Date(r.startTime) >= from);
    }
    if (historyState.endDate) {
        const to = new Date(`${historyState.endDate}T23:59:59`);
        filtered = filtered.filter((r) => new Date(r.startTime) <= to);
    }

    filtered.sort((a, b) => {
        if (historyState.sort === "startTime,desc") {
            return new Date(b.startTime) - new Date(a.startTime);
        }
        if (historyState.sort === "startTime,asc") {
            return new Date(a.startTime) - new Date(b.startTime);
        }
        return Number(b.id) - Number(a.id);
    });

    document.getElementById("filteredCount").textContent = filtered.length;

    if (filtered.length === 0) {
        listEl.innerHTML = "";
        emptyEl.classList.remove("hidden");
        paginationEl.classList.add("hidden");
        return;
    }

    emptyEl.classList.add("hidden");

    const totalPages = Math.ceil(filtered.length / historyState.size);
    if (historyState.page >= totalPages) historyState.page = 0;

    const startIdx = historyState.page * historyState.size;
    const pagedItems = filtered.slice(startIdx, startIdx + historyState.size);

    listEl.innerHTML = pagedItems.map((r) => buildReservationCardHtml(r, false)).join("");
    bindCardActionButtons(listEl);
    renderPagination(totalPages);
}

function buildReservationCardHtml(r, isActiveCard) {
    const meta = STATUS_META[r.status] || { label: r.status, muted: false };
    const resInfo = resourceMap.get(Number(r.resourceId)) || {};
    const resourceName = r.resourceName || resInfo.name || `자원 #${r.resourceId}`;
    const resourceType = r.resourceType || resInfo.type || "MEETING_ROOM";
    const location = r.resourceLocation || resInfo.location || "";
    const isMeetingRoom = resourceType === "MEETING_ROOM";
    const canCancel = ["PENDING", "CONFIRMED"].includes(r.status);

    const iconSvg = isMeetingRoom
        ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01"/><path d="M9 12v.01"/><path d="M9 15v.01"/></svg>`
        : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`;

    const ddayBadge = isActiveCard && r.startTime
        ? `<span class="res-dday-chip">${getRelativeTimeLabel(r.startTime)}</span>`
        : "";

    const rejectHtml = r.status === "REJECTED" && r.rejectReason
        ? `<div class="res-reject-box">반려 사유: ${escapeHtml(r.rejectReason)}</div>`
        : "";

    return `
        <article class="reservation-card ${isActiveCard ? "is-active-card" : "is-muted"}">
            <div class="res-card-left">
                <div class="res-type-icon">${iconSvg}</div>
                <div class="res-main-info">
                    <div class="res-top-row">
                        <span class="status-badge ${r.status}">${meta.label}</span>
                        <h3 class="res-resource-name">${escapeHtml(resourceName)}</h3>
                        ${location ? `<span class="res-location-tag">· ${escapeHtml(location)}</span>` : ""}
                    </div>
                    <div class="res-datetime-row">
                        <span>${formatDateTimeRange(r.startTime, r.endTime)}</span>
                        ${ddayBadge}
                    </div>
                    <div class="res-purpose-row">사용 목적: ${escapeHtml(r.purpose || "-")}</div>
                    ${rejectHtml}
                </div>
            </div>

            <div class="res-card-right">
                <span class="res-created-label">신청일 ${formatShortDate(r.createdAt)}</span>
                <div class="res-actions">
                    <button type="button" class="btn-card-detail" data-id="${r.id}">상세 보기</button>
                    ${canCancel ? `<button type="button" class="btn-card-cancel" data-id="${r.id}">예약 취소</button>` : ""}
                </div>
            </div>
        </article>
    `;
}

function bindCardActionButtons(containerEl) {
    containerEl.querySelectorAll(".btn-card-detail").forEach((btn) => {
        btn.addEventListener("click", () => openReservationDetail(Number(btn.dataset.id)));
    });

    containerEl.querySelectorAll(".btn-card-cancel").forEach((btn) => {
        btn.addEventListener("click", () => cancelReservation(Number(btn.dataset.id)));
    });
}

function renderPagination(totalPages) {
    const paginationEl = document.getElementById("pagination");
    if (totalPages <= 1) {
        paginationEl.classList.add("hidden");
        return;
    }

    paginationEl.classList.remove("hidden");
    let html = `<button type="button" class="page-btn" data-page="${historyState.page - 1}" ${historyState.page === 0 ? "disabled" : ""}>이전</button>`;

    for (let i = 0; i < totalPages; i++) {
        html += `<button type="button" class="page-btn ${i === historyState.page ? "active" : ""}" data-page="${i}">${i + 1}</button>`;
    }

    html += `<button type="button" class="page-btn" data-page="${historyState.page + 1}" ${historyState.page >= totalPages - 1 ? "disabled" : ""}>다음</button>`;
    paginationEl.innerHTML = html;

    paginationEl.querySelectorAll(".page-btn:not(:disabled)").forEach((btn) => {
        btn.addEventListener("click", () => {
            historyState.page = Number(btn.dataset.page);
            renderHistorySection();
        });
    });
}

async function openReservationDetail(reservationId) {
    try {
        const res = await fetch(`${API_BASE_URL}/api/reservations/${reservationId}`, {
            credentials: "include"
        });
        if (!res.ok) {
            throw new Error("예약 상세 정보를 불러오지 못했습니다.");
        }

        const r = await res.json();
        const meta = STATUS_META[r.status] || { label: r.status };
        const resInfo = resourceMap.get(Number(r.resourceId)) || {};

        const resourceName = r.resourceName || resInfo.name || `자원 #${r.resourceId}`;
        const resourceType = (r.resourceType || resInfo.type) === "EQUIPMENT" ? "공용 장비" : "회의실";
        const location = r.resourceLocation || resInfo.location || "사내";
        const capacity = resInfo.capacity ? ` · 최대 ${resInfo.capacity}명` : "";

        document.getElementById("detailReservationNo").textContent = `예약 번호 #${r.id}`;
        document.getElementById("detailModalTitle").textContent = resourceName;

        const badgeEl = document.getElementById("detailStatusBadge");
        badgeEl.className = `status-badge ${r.status}`;
        badgeEl.textContent = meta.label;

        document.getElementById("detailCreatedAt").textContent = `신청일: ${formatShortDate(r.createdAt)}`;
        document.getElementById("detailResourceType").textContent = resourceType;
        document.getElementById("detailResourceLocation").textContent = `${location}${capacity}`;
        document.getElementById("detailDateTime").textContent = formatDateTimeRange(r.startTime, r.endTime);
        document.getElementById("detailPurpose").textContent = r.purpose || "-";

        const rejectRow = document.getElementById("detailRejectRow");
        if (r.status === "REJECTED" && r.rejectReason) {
            rejectRow.classList.remove("hidden");
            document.getElementById("detailRejectReason").textContent = r.rejectReason;
        } else {
            rejectRow.classList.add("hidden");
        }

        const cancelBtn = document.getElementById("modalCancelReservationBtn");
        if (["PENDING", "CONFIRMED"].includes(r.status)) {
            cancelBtn.classList.remove("hidden");
            cancelBtn.onclick = async () => {
                await cancelReservation(r.id);
                closeDetailModal();
            };
        } else {
            cancelBtn.classList.add("hidden");
        }

        document.getElementById("detailModal").classList.remove("hidden");
    } catch (error) {
        showToast(error.message, "error");
    }
}

function closeDetailModal() {
    document.getElementById("detailModal").classList.add("hidden");
}

async function cancelReservation(reservationId) {
    if (!confirm("선택한 예약을 취소하시겠습니까?")) return;

    try {
        const res = await fetch(`${API_BASE_URL}/api/reservations/${reservationId}/cancel`, {
            method: "PATCH",
            credentials: "include"
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.message || "예약 취소에 실패했습니다.");
        }

        showToast("예약이 정상적으로 취소되었습니다.", "success");
        await loadAndRenderAll();
    } catch (error) {
        showToast(error.message, "error");
    }
}

async function handleLogout() {
    try {
        await fetch(`${API_BASE_URL}/api/auth/logout`, {
            method: "POST",
            credentials: "include"
        });
    } finally {
        sessionStorage.removeItem("currentUser");
        window.location.href = "index.html";
    }
}

function handleSessionExpired() {
    sessionStorage.removeItem("currentUser");
    alert("로그인 세션이 만료되었습니다. 다시 로그인해 주세요.");
    window.location.href = "index.html";
}

function formatDateTimeRange(startStr, endStr) {
    if (!startStr || !endStr) return "-";
    const s = new Date(startStr);
    const e = new Date(endStr);
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    const pad = (n) => String(n).padStart(2, "0");

    const datePart = `${s.getFullYear()}.${pad(s.getMonth() + 1)}.${pad(s.getDate())}(${days[s.getDay()]})`;
    const startTime = `${pad(s.getHours())}:${pad(s.getMinutes())}`;
    const endTime = `${pad(e.getHours())}:${pad(e.getMinutes())}`;
    return `${datePart} ${startTime} ~ ${endTime}`;
}

function formatShortDate(dateStr) {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

function getRelativeTimeLabel(startStr) {
    const diffMs = new Date(startStr) - new Date();
    if (diffMs <= 0) return "진행중";
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 1) return `${Math.max(1, Math.floor(diffMs / 60000))}분 후`;
    if (diffHours < 24) return `${diffHours}시간 후`;
    const diffDays = Math.floor(diffHours / 24);
    return `D-${diffDays}`;
}

function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transition = "opacity 0.2s ease";
        setTimeout(() => toast.remove(), 200);
    }, 3200);
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

