const API_BASE_URL = "http://localhost:8080";

let allResources = [];
let activeReservationsList = [];
let currentFilter = {
    type: "",
    keyword: ""
};
let searchDebounceTimer = null;

document.addEventListener("DOMContentLoaded", async () => {
    const allowed = await initUserProfile();
    if (!allowed) return;

    initTimeSelectOptions();
    bindEvents();

    await refreshReservationsAndResources();
});

async function refreshReservationsAndResources() {
    await Promise.all([
        loadMyUpcomingReservations(),
        loadActiveReservations()
    ]);

    await Promise.all([
        loadTotalAvailableResourceCount(),
        loadResources()
    ]);
}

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
            const meRaw = await res.json();
            const me = unwrapUserPayload(meRaw);
            const mergedUser = { ...cachedUser, ...me };
            sessionStorage.setItem("currentUser", JSON.stringify(mergedUser));
            return applyUserChipUI(mergedUser);
        }
    } catch (err) {
        console.error("[GET /api/users/me] 호출 실패:", err);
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
            currentFilter.type = btn.dataset.type;
            loadResources();
        });
    });

    const keywordInput = document.getElementById("filterKeyword");
    const clearBtn = document.getElementById("clearKeywordBtn");

    keywordInput.addEventListener("input", (e) => {
        const val = e.target.value;
        clearBtn.classList.toggle("hidden", val.length === 0);
        currentFilter.keyword = val.trim();

        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => loadResources(), 250);
    });

    clearBtn.addEventListener("click", () => {
        keywordInput.value = "";
        clearBtn.classList.add("hidden");
        currentFilter.keyword = "";
        loadResources();
    });

    const resetAllFilters = () => {
        currentFilter = { type: "", keyword: "" };
        document.querySelectorAll(".segment-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.type === "");
        });
        keywordInput.value = "";
        clearBtn.classList.add("hidden");
        loadResources();
    };

    document.getElementById("resetFilterBtn").addEventListener("click", resetAllFilters);
    document.getElementById("emptyResetBtn").addEventListener("click", resetAllFilters);

    document.getElementById("closeModalBtn").addEventListener("click", closeReservationModal);
    document.getElementById("cancelModalBtn").addEventListener("click", closeReservationModal);
    document.getElementById("reservationModal").addEventListener("click", (e) => {
        if (e.target.id === "reservationModal") closeReservationModal();
    });

    document.getElementById("reserveDate").addEventListener("change", (e) => {
        const resourceId = Number(document.getElementById("modalResourceId").value);
        renderModalUnavailableSlots(resourceId, e.target.value);
    });

    document.querySelectorAll(".purpose-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            document.getElementById("reservePurpose").value = chip.dataset.purpose;
        });
    });

    document.getElementById("reservationForm").addEventListener("submit", handleReservationSubmit);
}

async function loadActiveReservations() {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const startIso = toLocalIsoString(startOfToday);

    try {
        const res = await fetch(
            `${API_BASE_URL}/api/reservations/occupied?startFrom=${encodeURIComponent(startIso)}`,
            { credentials: "include" }
        );
        if (!res.ok) return;

        const data = await res.json();
        activeReservationsList = Array.isArray(data) ? data : (data.content || []);
    } catch (err) {
        console.error("[GET /api/reservations/occupied] 조회 실패:", err);
    }
}

async function loadTotalAvailableResourceCount() {
    try {
        const res = await fetch(`${API_BASE_URL}/api/resources?status=AVAILABLE`, {
            credentials: "include"
        });
        if (!res.ok) return;

        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.content || []);
        document.getElementById("statAvailableCount").textContent = list.length;
    } catch {
        // 무시
    }
}

async function loadMyUpcomingReservations() {
    try {
        const nowIso = toLocalIsoString(new Date());
        const params = new URLSearchParams({
            startFrom: nowIso,
            page: "0",
            size: "30",
            sort: "startTime,asc"
        });

        const res = await fetch(`${API_BASE_URL}/api/reservations/my?${params}`, {
            credentials: "include"
        });

        if (res.status === 401 || res.status === 403) {
            handleSessionExpired();
            return;
        }

        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.content || []);

        const activeList = list.filter((r) => ["CONFIRMED", "PENDING", "IN_USE"].includes(r.status));
        document.getElementById("statMyActiveCount").textContent = activeList.length;

        renderUpcomingBanner(activeList);
    } catch {
        renderUpcomingBanner([]);
    }
}

function renderUpcomingBanner(reservations) {
    const summaryTextEl = document.getElementById("upcomingSummaryText");
    const emptyEl = document.getElementById("upcomingEmpty");
    const listEl = document.getElementById("upcomingList");

    if (!reservations || reservations.length === 0) {
        summaryTextEl.textContent = "예정된 일정 없음";
        emptyEl.classList.remove("hidden");
        listEl.classList.add("hidden");
        listEl.innerHTML = "";
        return;
    }

    summaryTextEl.textContent = `총 ${reservations.length}건의 예정된 일정`;
    emptyEl.classList.add("hidden");
    listEl.classList.remove("hidden");

    const statusBadgeMap = {
        CONFIRMED: { text: "예약 확정", cls: "confirmed" },
        PENDING: { text: "승인 대기", cls: "pending" },
        IN_USE: { text: "이용중", cls: "in-use" }
    };

    listEl.innerHTML = reservations.map((r) => {
        const badge = statusBadgeMap[r.status] || { text: "예약됨", cls: "confirmed" };
        const resourceName = r.resourceName || r.resource?.name || `자원 #${r.resourceId}`;
        const timeRange = formatDateTimeRange(r.startTime, r.endTime);
        const dday = getRelativeTimeLabel(r.startTime);

        return `
            <li class="upcoming-item">
                <div class="upcoming-item-info">
                    <span class="status-pill ${badge.cls}">${badge.text}</span>
                    <span class="upcoming-item-resource">${escapeHtml(resourceName)}</span>
                    <span class="upcoming-item-time">${timeRange}</span>
                    <span class="upcoming-item-dday">${dday}</span>
                </div>
                <button type="button" class="btn-mini-cancel" data-id="${r.id}">취소</button>
            </li>
        `;
    }).join("");

    listEl.querySelectorAll(".btn-mini-cancel").forEach((btn) => {
        btn.addEventListener("click", () => {
            cancelReservation(Number(btn.dataset.id));
        });
    });
}

async function loadResources() {
    const gridEl = document.getElementById("resourceGrid");
    const emptyEl = document.getElementById("emptyState");

    const params = new URLSearchParams();
    if (currentFilter.type) params.append("type", currentFilter.type);
    if (currentFilter.keyword) params.append("keyword", currentFilter.keyword);

    try {
        const res = await fetch(`${API_BASE_URL}/api/resources?${params.toString()}`, {
            credentials: "include"
        });

        if (res.status === 401 || res.status === 403) {
            handleSessionExpired();
            return;
        }

        const data = await res.json();
        const rawList = Array.isArray(data) ? data : (data.content || []);

        const sortedList = [...rawList].sort((a, b) => {
            const rankA = a.status === "AVAILABLE" ? 0 : 1;
            const rankB = b.status === "AVAILABLE" ? 0 : 1;
            return rankA - rankB;
        });

        allResources = sortedList;
        document.getElementById("resourceTotalCount").textContent = allResources.length;

        if (allResources.length === 0) {
            gridEl.innerHTML = "";
            emptyEl.classList.remove("hidden");
            return;
        }

        emptyEl.classList.add("hidden");
        renderResourceCards(allResources);
    } catch {
        showToast("자원 목록을 불러오지 못했습니다. 서버 연결을 확인해 주세요.", "error");
    }
}

function renderResourceCards(resources) {
    const gridEl = document.getElementById("resourceGrid");
    gridEl.innerHTML = resources.map((item) => {
        const isAvailable = item.status === "AVAILABLE";
        const isMeetingRoom = item.type === "MEETING_ROOM";
        const typeLabel = isMeetingRoom ? "회의실" : "공용 장비";
        const capacityText = item.capacity ? `최대 ${item.capacity}명` : "인원 제한 없음";

        const iconSvg = isMeetingRoom
            ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01"/><path d="M9 12v.01"/><path d="M9 15v.01"/></svg>`
            : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`;

        return `
            <article class="resource-card ${isAvailable ? "" : "is-grayed"}">
                <div>
                    <div class="card-top">
                        <div class="resource-type-icon">${iconSvg}</div>
                        <div class="card-badges">
                            <span class="badge ${isAvailable ? "badge-available" : "badge-unavailable"}">
                                ${isAvailable ? "예약 가능" : "사용 불가"}
                            </span>
                            <span class="badge ${item.approvalRequired ? "badge-approval" : "badge-instant"}">
                                ${item.approvalRequired ? "관리자 승인" : "즉시 확정"}
                            </span>
                        </div>
                    </div>

                    <div class="card-body">
                        <div class="resource-category-label">${typeLabel}</div>
                        <h3 class="resource-name">${escapeHtml(item.name)}</h3>

                        <div class="resource-specs">
                            <span class="spec-item">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                    <circle cx="12" cy="10" r="3"></circle>
                                </svg>
                                ${escapeHtml(item.location || "위치 미지정")}
                            </span>
                            <span class="spec-item">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                    <circle cx="9" cy="7" r="4"></circle>
                                </svg>
                                ${capacityText}
                            </span>
                        </div>

                        <p class="resource-desc">${escapeHtml(item.description || "등록된 상세 설명이 없습니다.")}</p>
                    </div>
                </div>

                <div class="card-footer">
                    <button type="button"
                            class="btn-primary open-reserve-btn"
                            data-id="${item.id}"
                            ${isAvailable ? "" : "disabled"}>
                        ${isAvailable ? "예약하기" : "현재 예약 불가"}
                    </button>
                </div>
            </article>
        `;
    }).join("");

    gridEl.querySelectorAll(".open-reserve-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const target = allResources.find((r) => String(r.id) === btn.dataset.id);
            if (target) openReservationModal(target);
        });
    });
}

function openReservationModal(resource) {
    document.getElementById("modalResourceId").value = resource.id;
    document.getElementById("modalResourceTypeBadge").textContent =
        resource.type === "MEETING_ROOM" ? "회의실 예약 신청" : "공용 장비 예약 신청";
    document.getElementById("modalResourceName").textContent = resource.name;

    const policyTag = document.getElementById("modalApprovalPolicy");
    const policyNotice = document.getElementById("modalApprovalNotice");
    if (resource.approvalRequired) {
        policyTag.textContent = "관리자 승인 필요";
        policyNotice.textContent = "이 자원은 관리자 승인 후 최종 확정됩니다. 신청 후 '내 예약 내역'에서 승인 상태를 확인할 수 있습니다.";
    } else {
        policyTag.textContent = "즉시 확정";
        policyNotice.textContent = "예약 신청 즉시 확정되며, 중복된 시간대 예약이 있는 경우 자동으로 안내됩니다.";
    }

    const capText = resource.capacity ? `최대 ${resource.capacity}명 수용` : "인원 제한 없음";
    document.getElementById("modalResourceMeta").textContent = `${resource.location || "사내"} · ${capText}`;

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;

    const dateInput = document.getElementById("reserveDate");
    dateInput.min = dateStr;
    dateInput.value = dateStr;

    document.getElementById("reserveStartTime").value = "14:00";
    document.getElementById("reserveEndTime").value = "15:00";
    document.getElementById("reservePurpose").value = "";

    renderModalUnavailableSlots(Number(resource.id), dateStr);

    document.getElementById("reservationModal").classList.remove("hidden");
}

function renderModalUnavailableSlots(resourceId, selectedDateStr) {
    const dateLabelEl = document.getElementById("bookedSlotsDateLabel");
    const listEl = document.getElementById("bookedSlotsList");

    if (selectedDateStr) {
        const [, m, d] = selectedDateStr.split("-");
        dateLabelEl.textContent = `${Number(m)}월 ${Number(d)}일 기준`;
    } else {
        dateLabelEl.textContent = "";
    }

    const matched = activeReservationsList
        .filter((r) => {
            const resId = Number(r.resourceId ?? r.resource?.id);
            if (resId !== resourceId) return false;
            if (!r.startTime || !selectedDateStr) return false;
            return String(r.startTime).startsWith(selectedDateStr);
        })
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

    if (matched.length === 0) {
        listEl.innerHTML = `<span class="booked-empty-text">해당 날짜에 예약 불가능한 시간이 없습니다.</span>`;
        return;
    }

    const pad = (n) => String(n).padStart(2, "0");
    listEl.innerHTML = matched.map((r) => {
        const s = new Date(r.startTime);
        const e = new Date(r.endTime);
        const rangeText = `${pad(s.getHours())}:${pad(s.getMinutes())} ~ ${pad(e.getHours())}:${pad(e.getMinutes())}`;
        const statusText = r.status === "PENDING" ? "승인 대기" : "예약 확정";
        return `<span class="booked-slot-badge">${rangeText} (${statusText})</span>`;
    }).join("");
}

function closeReservationModal() {
    document.getElementById("reservationModal").classList.add("hidden");
}

async function handleReservationSubmit(e) {
    e.preventDefault();

    const resourceId = Number(document.getElementById("modalResourceId").value);
    const date = document.getElementById("reserveDate").value;
    const start = document.getElementById("reserveStartTime").value;
    const end = document.getElementById("reserveEndTime").value;
    const purpose = document.getElementById("reservePurpose").value.trim();

    if (!date || !start || !end) {
        showToast("이용 날짜와 시작·종료 시간을 모두 선택해 주세요.", "error");
        return;
    }

    if (start >= end) {
        showToast("종료 시간은 시작 시간보다 늦어야 합니다.", "error");
        return;
    }

    if (!purpose) {
        showToast("사용 목적을 입력해 주세요.", "error");
        return;
    }

    const startTime = `${date}T${start}:00`;
    const endTime = `${date}T${end}:00`;

    const submitBtn = document.getElementById("submitReservationBtn");
    submitBtn.disabled = true;
    submitBtn.textContent = "예약 처리 중...";

    try {
        const res = await fetch(`${API_BASE_URL}/api/reservations`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({ resourceId, startTime, endTime, purpose })
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            throw new Error(data.message || "예약 신청에 실패했습니다. 시간 중복 여부를 확인해 주세요.");
        }

        closeReservationModal();
        showToast("예약 신청이 완료되었습니다!", "success");

        await refreshReservationsAndResources();
    } catch (error) {
        showToast(error.message, "error");
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "예약 신청하기";
    }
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

        await refreshReservationsAndResources();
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

function initTimeSelectOptions() {
    const startSelect = document.getElementById("reserveStartTime");
    const endSelect = document.getElementById("reserveEndTime");
    const options = [];

    for (let h = 8; h <= 21; h++) {
        for (const m of ["00", "30"]) {
            if (h === 21 && m === "30") continue;
            const time = `${String(h).padStart(2, "0")}:${m}`;
            options.push(`<option value="${time}">${time}</option>`);
        }
    }

    startSelect.innerHTML = options.join("");
    endSelect.innerHTML = options.join("");
}

function toLocalIsoString(date) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

function formatDateTimeRange(startStr, endStr) {
    if (!startStr || !endStr) return "";
    const s = new Date(startStr);
    const e = new Date(endStr);
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    const pad = (n) => String(n).padStart(2, "0");

    const datePart = `${s.getMonth() + 1}월 ${s.getDate()}일(${days[s.getDay()]})`;
    const startTime = `${pad(s.getHours())}:${pad(s.getMinutes())}`;
    const endTime = `${pad(e.getHours())}:${pad(e.getMinutes())}`;
    return `${datePart} ${startTime} ~ ${endTime}`;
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

