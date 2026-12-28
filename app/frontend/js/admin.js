const API_BASE_URL = "http://localhost:8080";

let allAdminResources = [];
let filterType = "";
let includeInactive = false;

document.addEventListener("DOMContentLoaded", async () => {
    const isAdmin = await checkAdminAndRenderProfile();
    if (!isAdmin) return;

    bindEvents();
    await loadAdminResources();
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
            filterType = btn.dataset.type;
            renderAdminList();
        });
    });

    document.getElementById("showInactiveToggle").addEventListener("change", (e) => {
        includeInactive = e.target.checked;
        renderAdminList();
    });

    document.getElementById("openCreateModalBtn").addEventListener("click", openCreateModal);
    document.getElementById("closeModalBtn").addEventListener("click", closeModal);
    document.getElementById("cancelModalBtn").addEventListener("click", closeModal);
    document.getElementById("resourceModal").addEventListener("click", (e) => {
        if (e.target.id === "resourceModal") closeModal();
    });

    document.getElementById("resourceForm").addEventListener("submit", handleSaveResource);
}

async function loadAdminResources() {
    try {
        const res = await fetch(`${API_BASE_URL}/api/resources`, { credentials: "include" });
        if (!res.ok) throw new Error("자원 목록을 불러오지 못했습니다.");

        const data = await res.json();
        allAdminResources = Array.isArray(data) ? data : (data.content || []);

        updateSummaryStats();
        renderAdminList();
    } catch (err) {
        showToast(err.message, "error");
    }
}

function updateSummaryStats() {
    const activeCount = allAdminResources.filter((r) => r.status === "AVAILABLE").length;
    const inactiveCount = allAdminResources.filter((r) => r.status !== "AVAILABLE").length;

    document.getElementById("statActiveCount").textContent = activeCount;
    document.getElementById("statInactiveCount").textContent = inactiveCount;
}

function renderAdminList() {
    const listEl = document.getElementById("adminResourceList");
    const emptyEl = document.getElementById("emptyState");

    let filtered = [...allAdminResources];

    if (!includeInactive) {
        filtered = filtered.filter((r) => r.status === "AVAILABLE");
    }

    if (filterType) {
        filtered = filtered.filter((r) => r.type === filterType);
    }

    filtered.sort((a, b) => (a.status === "AVAILABLE" ? 0 : 1) - (b.status === "AVAILABLE" ? 0 : 1));

    document.getElementById("listCount").textContent = filtered.length;

    if (filtered.length === 0) {
        listEl.innerHTML = "";
        emptyEl.classList.remove("hidden");
        return;
    }

    emptyEl.classList.add("hidden");
    listEl.innerHTML = filtered.map((r) => {
        const isActive = r.status === "AVAILABLE";
        const typeLabel = r.type === "MEETING_ROOM" ? "회의실" : "공용 장비";
        const capacityText = r.capacity ? ` · 최대 ${r.capacity}명` : "";
        const needsApproval = Boolean(r.approvalRequired ?? r.requiresApproval ?? r.needApproval);
        const approvalText = needsApproval ? " · 관리자 승인 필요" : " · 즉시 확정";

        return `
            <article class="admin-card ${isActive ? "" : "is-inactive"}">
                <div class="admin-card-main">
                    <div class="admin-card-top">
                        <span class="type-pill">${typeLabel}</span>
                        <span class="status-pill ${isActive ? "active" : "inactive"}">
                            ${isActive ? "활성" : "비활성"}
                        </span>
                        <h3 class="admin-res-name">${escapeHtml(r.name)}</h3>
                    </div>
                    <div class="admin-res-meta">
                        위치: ${escapeHtml(r.location || "미지정")}${capacityText}${approvalText}
                    </div>
                    <p class="admin-res-desc">${escapeHtml(r.description || "상세 설명 없음")}</p>
                </div>

                <div class="admin-card-actions">
                    <button type="button" class="btn-edit" data-id="${r.id}">수정</button>
                    ${isActive
            ? `<button type="button" class="btn-deactivate" data-id="${r.id}">비활성화</button>`
            : `<button type="button" class="btn-activate" data-id="${r.id}">활성화</button>`
        }
                </div>
            </article>
        `;
    }).join("");

    listEl.querySelectorAll(".btn-edit").forEach((btn) => {
        btn.addEventListener("click", () => {
            const target = allAdminResources.find((r) => String(r.id) === btn.dataset.id);
            if (target) openEditModal(target);
        });
    });

    listEl.querySelectorAll(".btn-deactivate").forEach((btn) => {
        btn.addEventListener("click", () => toggleResourceStatus(Number(btn.dataset.id), "UNAVAILABLE"));
    });

    listEl.querySelectorAll(".btn-activate").forEach((btn) => {
        btn.addEventListener("click", () => toggleResourceStatus(Number(btn.dataset.id), "AVAILABLE"));
    });
}

function openCreateModal() {
    document.getElementById("editResourceId").value = "";
    document.getElementById("resourceModalEyebrow").textContent = "새 자원 등록";
    document.getElementById("resourceModalTitle").textContent = "자원 등록";
    document.getElementById("resName").value = "";
    document.getElementById("resType").value = "MEETING_ROOM";
    document.getElementById("resStatus").value = "AVAILABLE";
    document.getElementById("resLocation").value = "";
    document.getElementById("resCapacity").value = "";
    document.getElementById("resApprovalRequired").checked = false;
    document.getElementById("resDescription").value = "";
    document.getElementById("resourceModal").classList.remove("hidden");
}

function openEditModal(resource) {
    document.getElementById("editResourceId").value = resource.id;
    document.getElementById("resourceModalEyebrow").textContent = `자원 #${resource.id} 수정`;
    document.getElementById("resourceModalTitle").textContent = "자원 정보 수정";
    document.getElementById("resName").value = resource.name || "";
    document.getElementById("resType").value = resource.type || "MEETING_ROOM";
    document.getElementById("resStatus").value = resource.status === "AVAILABLE" ? "AVAILABLE" : "UNAVAILABLE";
    document.getElementById("resLocation").value = resource.location || "";
    document.getElementById("resCapacity").value = resource.capacity || "";
    document.getElementById("resApprovalRequired").checked = Boolean(
        resource.approvalRequired ?? resource.requiresApproval ?? resource.needApproval
    );
    document.getElementById("resDescription").value = resource.description || "";
    document.getElementById("resourceModal").classList.remove("hidden");
}

function closeModal() {
    document.getElementById("resourceModal").classList.add("hidden");
}

async function handleSaveResource(e) {
    e.preventDefault();

    const id = document.getElementById("editResourceId").value;
    const name = document.getElementById("resName").value.trim();
    const type = document.getElementById("resType").value;
    const status = document.getElementById("resStatus").value;
    const location = document.getElementById("resLocation").value.trim();
    const capacityRaw = document.getElementById("resCapacity").value;
    const approvalRequired = document.getElementById("resApprovalRequired").checked;
    const description = document.getElementById("resDescription").value.trim();

    if (!name || !location) {
        showToast("자원명과 보유 위치를 입력해 주세요.", "error");
        return;
    }

    const payload = {
        name,
        type,
        status,
        location,
        description,
        approvalRequired,
        requiresApproval: approvalRequired,
        ...(capacityRaw ? { capacity: Number(capacityRaw) } : {})
    };

    const isEdit = Boolean(id);
    const url = isEdit
        ? `${API_BASE_URL}/api/admin/resources/${id}`
        : `${API_BASE_URL}/api/admin/resources`;
    const method = isEdit ? "PUT" : "POST";

    const saveBtn = document.getElementById("saveResourceBtn");
    saveBtn.disabled = true;
    saveBtn.textContent = "저장 중...";

    try {
        const res = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(payload)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.message || "자원 저장에 실패했습니다.");
        }

        closeModal();
        showToast(isEdit ? "자원이 수정되었습니다." : "새 자원이 등록되었습니다.", "success");
        await loadAdminResources();
    } catch (err) {
        showToast(err.message, "error");
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "저장하기";
    }
}

async function toggleResourceStatus(resourceId, nextStatus) {
    const target = allAdminResources.find((r) => Number(r.id) === resourceId);
    if (!target) return;

    const actionText = nextStatus === "UNAVAILABLE" ? "비활성화" : "활성화";
    if (!confirm(`'${target.name}' 자원을 ${actionText}하시겠습니까?`)) return;

    try {
        const res = await fetch(`${API_BASE_URL}/api/admin/resources/${resourceId}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ status: nextStatus })
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.message || `자원 ${actionText}에 실패했습니다.`);
        }

        showToast(`자원이 ${actionText}되었습니다.`, "success");
        await loadAdminResources();
    } catch (err) {
        showToast(err.message, "error");
    }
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

