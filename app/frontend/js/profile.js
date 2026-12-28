const API_BASE_URL = "http://localhost:8080";
let currentUserData = {};

document.addEventListener("DOMContentLoaded", async () => {
    await loadUserProfile();
    bindEvents();
});

async function loadUserProfile() {
    const raw = sessionStorage.getItem("currentUser");
    if (!raw) {
        window.location.href = "index.html";
        return;
    }

    let cachedUser = {};
    try {
        cachedUser = unwrapUserPayload(JSON.parse(raw));
    } catch {
        window.location.href = "index.html";
        return;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/api/users/me`, {
            method: "GET",
            credentials: "include"
        });

        if (res.status === 401 || res.status === 403) {
            handleSessionExpired();
            return;
        }

        if (res.ok) {
            const me = unwrapUserPayload(await res.json());
            currentUserData = { ...cachedUser, ...me };
            sessionStorage.setItem("currentUser", JSON.stringify(currentUserData));
            populateProfileFields(currentUserData);
            return;
        }
    } catch {
        // 캐시된 정보로 폴백
    }

    currentUserData = cachedUser;
    populateProfileFields(currentUserData);
}

function unwrapUserPayload(payload) {
    if (!payload || typeof payload !== "object") return {};
    if (payload.data && typeof payload.data === "object") return payload.data;
    if (payload.result && typeof payload.result === "object") return payload.result;
    if (payload.user && typeof payload.user === "object") return payload.user;
    return payload;
}

function populateProfileFields(user) {
    const displayName = user.name || user.userName || user.realName || user.loginId || "사용자";
    const displayDept = user.department || user.dept || user.team || "부서 미지정";
    const loginId = user.loginId || user.username || user.userId || "";
    const role = String(user.role || "").toUpperCase();
    const isAdmin = role.includes("ADMIN") || loginId === "admin";

    document.getElementById("userName").textContent = displayName;
    document.getElementById("userDept").textContent = displayDept;
    document.getElementById("userAvatar").textContent = displayName.charAt(0).toUpperCase();

    document.getElementById("largeAvatar").textContent = displayName.charAt(0).toUpperCase();
    document.getElementById("profileHeadingName").textContent = displayName;
    document.getElementById("profileSubMeta").textContent = `${displayDept} · ${isAdmin ? "관리자" : "일반 사용자"}`;

    document.getElementById("loginIdField").value = loginId;
    document.getElementById("nameField").value = displayName;

    const deptSelect = document.getElementById("departmentField");
    const rawDept = user.department || user.dept || user.team || "";
    if (rawDept && ![...deptSelect.options].some((opt) => opt.value === rawDept)) {
        const extraOpt = document.createElement("option");
        extraOpt.value = rawDept;
        extraOpt.textContent = rawDept;
        deptSelect.prepend(extraOpt);
    }
    deptSelect.value = rawDept || "개발팀";

    document.getElementById("newPasswordField").value = "";
    document.getElementById("confirmPasswordField").value = "";

    if (isAdmin) {
        document.querySelectorAll(".gnb-nav .nav-link").forEach((link) => {
            if (link.id !== "navAdmin") link.classList.add("hidden");
        });
        const adminNav = document.getElementById("navAdmin");
        if (adminNav) {
            adminNav.classList.remove("hidden");
            adminNav.href = "admin.html";
        }
        const backLink = document.querySelector(".btn-back-link");
        if (backLink) {
            backLink.href = "admin.html";
            backLink.textContent = "← 관리자 콘솔로 돌아가기";
        }
    }
}

function bindEvents() {
    document.getElementById("userProfileChip").addEventListener("click", () => {
        window.location.href = "profile.html";
    });

    document.getElementById("logoutBtn").addEventListener("click", handleLogout);

    document.getElementById("cancelEditBtn").addEventListener("click", () => {
        populateProfileFields(currentUserData);
        showToast("입력 내용이 원래 정보로 되돌려졌습니다.", "success");
    });

    document.getElementById("profileForm").addEventListener("submit", handleProfileSave);
}

async function handleProfileSave(e) {
    e.preventDefault();

    const department = document.getElementById("departmentField").value.trim();
    const newPassword = document.getElementById("newPasswordField").value;
    const confirmPassword = document.getElementById("confirmPasswordField").value;

    if (!department) {
        showToast("부서를 선택해 주세요.", "error");
        return;
    }

    const isPasswordChanged = newPassword.length > 0 || confirmPassword.length > 0;

    if (isPasswordChanged) {
        if (newPassword.length < 4) {
            showToast("새 비밀번호는 4자 이상 입력해 주세요.", "error");
            return;
        }
        if (newPassword !== confirmPassword) {
            showToast("새 비밀번호와 비밀번호 확인이 일치하지 않습니다.", "error");
            return;
        }
    }

    const payload = {
        department,
        ...(isPasswordChanged ? { password: newPassword } : {})
    };

    const saveBtn = document.getElementById("saveProfileBtn");
    saveBtn.disabled = true;
    saveBtn.textContent = "저장 중...";

    try {
        let res = await fetch(`${API_BASE_URL}/api/users/me`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(payload)
        });

        if (res.status === 405) {
            res = await fetch(`${API_BASE_URL}/api/users/me`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(payload)
            });
        }

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.message || "내 정보 수정에 실패했습니다.");
        }

        const updatedServerUser = unwrapUserPayload(data);
        currentUserData = {
            ...currentUserData,
            ...updatedServerUser,
            department
        };
        sessionStorage.setItem("currentUser", JSON.stringify(currentUserData));

        if (isPasswordChanged) {
            showToast("비밀번호가 변경되었습니다. 다시 로그인해 주세요.", "success");
            setTimeout(() => {
                forceLogoutToLogin();
            }, 800);
        } else {
            populateProfileFields(currentUserData);
            showToast("부서 정보가 변경되었습니다.", "success");
        }
    } catch (error) {
        showToast(error.message, "error");
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "정보 저장";
    }
}

async function forceLogoutToLogin() {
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

async function handleLogout() {
    await forceLogoutToLogin();
}

function handleSessionExpired() {
    sessionStorage.removeItem("currentUser");
    alert("로그인 세션이 만료되었습니다. 다시 로그인해 주세요.");
    window.location.href = "index.html";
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

