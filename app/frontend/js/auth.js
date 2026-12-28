const API_BASE_URL = "http://localhost:8080";

const tabButtons = document.querySelectorAll(".tab-btn");
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const alertBox = document.getElementById("alertBox");

function showAlert(message, type = "error") {
    alertBox.textContent = message;
    alertBox.className = `alert-box ${type}`;
}

function clearAlert() {
    alertBox.textContent = "";
    alertBox.className = "alert-box hidden";
}

function switchTab(targetTab) {
    clearAlert();
    tabButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === targetTab);
    });
    loginForm.classList.toggle("active", targetTab === "login");
    signupForm.classList.toggle("active", targetTab === "signup");
}

tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

// 로그인 처리
loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();

    const loginId = document.getElementById("loginId").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!loginId || !password) {
        showAlert("아이디와 비밀번호를 모두 입력해 주세요.");
        return;
    }

    const submitBtn = document.getElementById("loginSubmitBtn");
    submitBtn.disabled = true;
    submitBtn.textContent = "로그인 중...";

    try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({ loginId, password })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || "아이디 또는 비밀번호가 올바르지 않습니다.");
        }

        // 로그인 응답 데이터(없을 경우 입력한 loginId라도 보존)
        const userInfo = Object.keys(data).length > 0 ? data : { loginId };
        sessionStorage.setItem("currentUser", JSON.stringify(userInfo));
        showAlert("로그인에 성공했습니다. 포털로 이동합니다...", "success");

        setTimeout(() => {
            window.location.href = "main.html";
        }, 400);
    } catch (error) {
        showAlert(error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "로그인";
    }
});

// 회원가입 처리
signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();

    const loginId = document.getElementById("signupLoginId").value.trim();
    const name = document.getElementById("signupName").value.trim();
    const department = document.getElementById("signupDepartment").value;
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;
    const passwordConfirm = document.getElementById("signupPasswordConfirm").value;

    if (!loginId || !name || !department || !email || !password) {
        showAlert("모든 항목을 입력 및 선택해 주세요.");
        return;
    }

    if (password !== passwordConfirm) {
        showAlert("비밀번호와 비밀번호 확인이 일치하지 않습니다.");
        return;
    }

    const submitBtn = document.getElementById("signupSubmitBtn");
    submitBtn.disabled = true;
    submitBtn.textContent = "가입 처리 중...";

    try {
        const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({ loginId, password, name, department, email })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || "회원가입에 실패했습니다. 입력 내용을 확인해 주세요.");
        }

        signupForm.reset();
        switchTab("login");
        document.getElementById("loginId").value = loginId;
        showAlert("회원가입이 완료되었습니다. 로그인해 주세요.", "success");
    } catch (error) {
        showAlert(error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "회원가입";
    }
});

