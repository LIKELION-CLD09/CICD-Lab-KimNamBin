const API_BASE_URL = "http://localhost:8080";

let allReservations = [];
let statusFilter = "PENDING";

const STATUS_LABELS = {
    PENDING: "승인 대기",
    CONFIRMED: "예약 확정",
    IN_USE: "이용중",
    NO_SHOW: "노쇼",
    REJECTED: "승인 반려",
    COMPLETED: "이용 완료"
};

document.addEventListener("DOMContentLoaded", async () => {
    const isAdmin = await checkAdminAndRenderProfile();
    if (!isAdmin) return;

    bindEvents();
    await loadAllReservations();
});

async function checkAdminAndRenderProfile() {
    const raw = sessionStorage.getItem("currentUser");
    if (!raw) {
        window.location.href = "index.html";
        return false;
    }

    let user = {};
    try {
        const parsed = JSON.parse(raw);
        user = parsed.data || parsed.result || parsed.user || parsed;
    } catch {
        window.location.href = "index.html";
        return false;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/api/users/me`, { credentials: "include" });
        if (res.status === 401 || res.status === 403) {
            sessionStorage.removeItem("currentUser");
            window.location.href = "index.html";
            return false;
        }
        if (res.ok) {
            const me = await res.json();
            user = { ...user, ...(me.data || me.result || me.user || me) };
            sessionStorage.setItem("currentUser", JSON.stringify(user));
        }
    } catch {
        // 캐시 정보 유지
    }

    const role = String(user.role || "").toUpperCase();
    const isAdmin = role.includes("ADMIN") || user.loginId === "admin";
    if (!isAdmin) {
        alert("관리자(ADMIN) 권한 계정만 접근할 수 있습니다.");
        window.location.href = "main.html";
        return false;
    }

    const displayName = user.name || user.loginId || "관리자";
    const displayDept = user.department || "관리부서";
    document.getElementById("userName").textContent = displayName;
    document.getElementById("userDept").textContent = displayDept;
    document.getElementById("userAvatar").textContent = displayName.charAt(0).toUpperCase();
    return true;
}

function bindEvents() {
    document.getElementById("logoutBtn").addEventListener("click", async () => {
        try {
            await fetch(`${API_BASE_URL}/api/auth/logout`, { method: "POST", credentials: "include" });
        } finally {
            sessionStorage.removeItem("currentUser");
            window.location.href = "index.html";
        }
    });

    document.getElementById("userProfileChip").addEventListener("click", () => {
        window.location.href = "profile.html";
    });

    document.querySelectorAll(".segment-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".segment-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            statusFilter = btn.dataset.status;
            renderReservationList();
        });
    });

    document.getElementById("closeRejectModalBtn").addEventListener("click", closeRejectModal);
    document.getElementById("cancelRejectModalBtn").addEventListener("click", closeRejectModal);
    document.getElementById("rejectModal").addEventListener("click", (e) => {
        if (e.target.id === "rejectModal") closeRejectModal();
    });

    document.getElementById("rejectForm").addEventListener("submit", handleRejectSubmit);
}

async function loadAllReservations() {
    const endpoints = [
        `${API_BASE_URL}/api/admin/reservations?page=0&size=300&sort=id,desc`,
        `${API_BASE_URL}/api/reservations?page=0&size=300&sort=id,desc`
    ];

    for (const url of endpoints) {
        try {
            const res = await fetch(url, { credentials: "include" });
            if (res.ok) {
                const data = await res.json();
                allReservations = Array.isArray(data) ? data : (data.content || []);
                updateStats();
                renderReservationList();
                return;
            }
        } catch {
            // 다음 후보 경로 시도
        }
    }

    showToast("예약 목록을 불러오지 못했습니다. 백엔드 관리자 예약 조회 API를 확인해 주세요.", "error");
}

function updateStats() {
    const pendingCount = allReservations.filter((r) => r.status === "PENDING").length;
    const confirmedCount = allReservations.filter((r) => ["CONFIRMED", "IN_USE"].includes(r.status)).length;
    const noShowCount = allReservations.filter((r) => r.status === "NO_SHOW").length;

    document.getElementById("statPendingCount").textContent = pendingCount;
    document.getElementById("statConfirmedCount").textContent = confirmedCount;
    document.getElementById("statNoShowCount").textContent = noShowCount;
}

function renderReservationList() {
    const listEl = document.getElementById("reservationAdminList");
    const emptyEl = document.getElementById("emptyState");

    let filtered = [...allReservations];
    if (statusFilter === "CONFIRMED") {
        filtered = filtered.filter((r) => ["CONFIRMED", "IN_USE"].includes(r.status));
    } else if (statusFilter !== "ALL") {
        filtered = filtered.filter((r) => r.status === statusFilter);
    }

    filtered.sort((a, b) => Number(b.id) - Number(a.id));
    document.getElementById("resListCount").textContent = filtered.length;

    if (filtered.length === 0) {
        listEl.innerHTML = "";
        emptyEl.classList.remove("hidden");
        return;
    }

    emptyEl.classList.add("hidden");
    listEl.innerHTML = filtered.map((r) => {
        const statusLabel = STATUS_LABELS[r.status] || r.status;
        const resourceName = r.resourceName || r.resource?.name || `자원 #${r.resourceId}`;
        const applicant = r.userName || r.applicantName || r.loginId || `사용자 #${r.userId || ""}`;
        const dept = r.department || r.userDepartment || "";
        const applicantText = dept ? `${applicant} (${dept})` : applicant;

        const isPending = r.status === "PENDING";
        const canMarkNoShow = ["CONFIRMED", "IN_USE"].includes(r.status);

        const rejectReasonHtml = r.rejectReason
            ? `<div class="res-reject-reason">반려 사유: ${escapeHtml(r.rejectReason)}</div>`
            : "";

        return `
            <article class="res-admin-card">
                <div class="res-admin-info">
                    <div class="res-admin-top">
                        <span class="status-pill ${r.status}">${statusLabel}</span>
                        <h3 class="res-admin-title">${escapeHtml(resourceName)}</h3>
                    </div>
                    <div class="res-admin-meta">
                        신청자: ${escapeHtml(applicantText)} · 시간: ${formatDateRange(r.startTime, r.endTime)}
                    </div>
                    <p class="res-admin-purpose">사용 목적: ${escapeHtml(r.purpose || "-")}</p>
                    ${rejectReasonHtml}
                </div>

                <div class="res-admin-actions">
                    ${isPending
            ? `
                            <button type="button" class="btn-approve" data-id="${r.id}">승인</button>
                            <button type="button" class="btn-reject" data-id="${r.id}">반려</button>
                        `
            : ""
        }
                    ${canMarkNoShow
            ? `<button type="button" class="btn-noshow" data-id="${r.id}">노쇼 처리</button>`
            : ""
        }
                </div>
            </article>
        `;
    }).join("");

    listEl.querySelectorAll(".btn-approve").forEach((btn) => {
        btn.addEventListener("click", () => handleApproveReservation(Number(btn.dataset.id)));
    });

    listEl.querySelectorAll(".btn-reject").forEach((btn) => {
        btn.addEventListener("click", () => openRejectModal(Number(btn.dataset.id)));
    });

    listEl.querySelectorAll(".btn-noshow").forEach((btn) => {
        btn.addEventListener("click", () => handleNoShowReservation(Number(btn.dataset.id)));
    });
}

async function handleApproveReservation(reservationId) {
    if (!confirm("해당 예약을 승인하시겠습니까?")) return;

    const candidates = [
        { url: `${API_BASE_URL}/api/admin/reservations/${reservationId}/approve`, method: "PATCH", body: null },
        { url: `${API_BASE_URL}/api/reservations/${reservationId}/approve`, method: "PATCH", body: null },
        { url: `${API_BASE_URL}/api/admin/reservations/${reservationId}/status`, method: "PATCH", body: { status: "CONFIRMED" } }
    ];

    try {
        await callFirstSupportedEndpoint(candidates, "예약 승인에 실패했습니다.");
        showToast("예약이 승인되었습니다.", "success");
        await loadAllReservations();
    } catch (err) {
        showToast(err.message, "error");
    }
}

function openRejectModal(reservationId) {
    const target = allReservations.find((r) => Number(r.id) === reservationId);
    if (!target) return;

    const resourceName = target.resourceName || target.resource?.name || `자원 #${target.resourceId}`;
    const applicant = target.userName || target.applicantName || target.loginId || "";

    document.getElementById("rejectReservationId").value = reservationId;
    document.getElementById("rejectTargetInfo").textContent =
        `${resourceName} · ${applicant} · ${formatDateRange(target.startTime, target.endTime)}`;
    document.getElementById("rejectReasonInput").value = "";
    document.getElementById("rejectModal").classList.remove("hidden");
}

function closeRejectModal() {
    document.getElementById("rejectModal").classList.add("hidden");
}

async function handleRejectSubmit(e) {
    e.preventDefault();

    const reservationId = Number(document.getElementById("rejectReservationId").value);
    const rejectReason = document.getElementById("rejectReasonInput").value.trim();

    if (!rejectReason) {
        showToast("반려 사유를 입력해 주세요.", "error");
        return;
    }

    const payload = { rejectReason, reason: rejectReason };
    const candidates = [
        { url: `${API_BASE_URL}/api/admin/reservations/${reservationId}/reject`, method: "PATCH", body: payload },
        { url: `${API_BASE_URL}/api/reservations/${reservationId}/reject`, method: "PATCH", body: payload },
        { url: `${API_BASE_URL}/api/admin/reservations/${reservationId}/status`, method: "PATCH", body: { status: "REJECTED", rejectReason } }
    ];

    const btn = document.getElementById("confirmRejectBtn");
    btn.disabled = true;
    btn.textContent = "처리 중...";

    try {
        await callFirstSupportedEndpoint(candidates, "예약 반려에 실패했습니다.");
        closeRejectModal();
        showToast("예약이 반려되었고 사유가 저장되었습니다.", "success");
        await loadAllReservations();
    } catch (err) {
        showToast(err.message, "error");
    } finally {
        btn.disabled = false;
        btn.textContent = "반려 확정";
    }
}

async function handleNoShowReservation(reservationId) {
    if (!confirm("해당 예약을 노쇼(NO_SHOW)로 처리하시겠습니까?")) return;

    const candidates = [
        { url: `${API_BASE_URL}/api/admin/reservations/${reservationId}/no-show`, method: "PATCH", body: null },
        { url: `${API_BASE_URL}/api/admin/reservations/${reservationId}/noshow`, method: "PATCH", body: null },
        { url: `${API_BASE_URL}/api/reservations/${reservationId}/no-show`, method: "PATCH", body: null },
        { url: `${API_BASE_URL}/api/admin/reservations/${reservationId}/status`, method: "PATCH", body: { status: "NO_SHOW" } }
    ];

    try {
        await callFirstSupportedEndpoint(candidates, "노쇼 처리에 실패했습니다.");
        showToast("노쇼 처리가 완료되었습니다.", "success");
        await loadAllReservations();
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function callFirstSupportedEndpoint(candidates, fallbackErrorMessage) {
    let lastError = new Error(fallbackErrorMessage);

    for (const item of candidates) {
        const res = await fetch(item.url, {
            method: item.method,
            headers: item.body ? { "Content-Type": "application/json" } : undefined,
            credentials: "include",
            body: item.body ? JSON.stringify(item.body) : undefined
        });

        if (res.ok) return;

        if (res.status !== 404 && res.status !== 405) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.message || fallbackErrorMessage);
        }

        const errData = await res.json().catch(() => ({}));
        if (errData.message) lastError = new Error(errData.message);
    }

    throw lastError;
}

function formatDateRange(startStr, endStr) {
    if (!startStr || !endStr) return "-";
    const s = new Date(startStr);
    const e = new Date(endStr);
    const pad = (n) => String(n).padStart(2, "0");
    return `${s.getMonth() + 1}/${s.getDate()} ${pad(s.getHours())}:${pad(s.getMinutes())} ~ ${pad(e.getHours())}:${pad(e.getMinutes())}`;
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

