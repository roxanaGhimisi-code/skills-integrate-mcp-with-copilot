document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const accountButton = document.getElementById("account-button");
  const loginModal = document.getElementById("login-modal");
  const closeLogin = document.getElementById("close-login");
  const loginForm = document.getElementById("login-form");
  const loginMessage = document.getElementById("login-message");
  const signupContainer = document.getElementById("signup-container");

  let adminToken = sessionStorage.getItem("adminToken");
  let loggedInUser = sessionStorage.getItem("adminUsername");

  function showMessage(element, text, className) {
    element.textContent = text;
    element.className = className;
    element.classList.remove("hidden");
  }

  function hideLoginModal() {
    loginModal.classList.add("hidden");
    loginMessage.className = "hidden";
  }

  function setAdminState(isAuthenticated, username = "") {
    if (isAuthenticated) {
      loggedInUser = username;
      if (loggedInUser) {
        sessionStorage.setItem("adminUsername", loggedInUser);
      }
      signupContainer.classList.remove("hidden");
      accountButton.textContent = "Logout";
      accountButton.setAttribute("aria-label", "Log out");
      accountButton.className = "account-button logout-button";
    } else {
      adminToken = "";
      loggedInUser = "";
      sessionStorage.removeItem("adminToken");
      sessionStorage.removeItem("adminUsername");
      signupContainer.classList.add("hidden");
      accountButton.textContent = "👤";
      accountButton.setAttribute("aria-label", "Open teacher login");
      accountButton.className = "account-button";
    }

    fetchActivities();
  }

  async function checkAuthStatus() {
    if (!adminToken) {
      setAdminState(false);
      return;
    }

    try {
      const response = await fetch("/auth/status", {
        headers: { "X-Admin-Token": adminToken },
      });
      const status = await response.json();
      setAdminState(status.authenticated, loggedInUser);
    } catch (error) {
      setAdminState(false);
    }
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      activitiesList.innerHTML = "";
      activitySelect.innerHTML =
        '<option value="">-- Select an activity --</option>';

      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";
        const spotsLeft = details.max_participants - details.participants.length;

        const deleteButtons = adminToken
          ? "delete-btn"
          : "delete-btn hidden";
        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants
                  .map(
                    (email) =>
                      `<li><span class="participant-email">${email}</span><button class="${deleteButtons}" data-activity="${name}" data-email="${email}" aria-label="Unregister ${email}">❌</button></li>`
                  )
                  .join("")}
              </ul>
            </div>`
            : "<p><em>No participants yet</em></p>";

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">${participantsHTML}</div>
        `;

        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: { "X-Admin-Token": adminToken },
        }
      );
      const result = await response.json();

      if (response.ok) {
        showMessage(messageDiv, result.message, "success");
        await fetchActivities();
      } else {
        showMessage(messageDiv, result.detail || "An error occurred", "error");
      }

      setTimeout(() => messageDiv.classList.add("hidden"), 5000);
    } catch (error) {
      showMessage(messageDiv, "Failed to unregister. Please try again.", "error");
    }
  }

  accountButton.addEventListener("click", async () => {
    if (adminToken) {
      await fetch("/auth/logout", {
        method: "POST",
        headers: { "X-Admin-Token": adminToken },
      });
      setAdminState(false);
      return;
    }

    loginModal.classList.remove("hidden");
    document.getElementById("username").focus();
  });

  closeLogin.addEventListener("click", hideLoginModal);

  loginModal.addEventListener("click", (event) => {
    if (event.target === loginModal) {
      hideLoginModal();
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    try {
      const response = await fetch(
        `/auth/login?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`,
        { method: "POST" }
      );
      const result = await response.json();

      if (response.ok) {
        adminToken = result.token;
        sessionStorage.setItem("adminToken", adminToken);
        hideLoginModal();
        loginForm.reset();
        setAdminState(true, result.username);
      } else {
        showMessage(loginMessage, result.detail || "Login failed", "error");
      }
    } catch (error) {
      showMessage(loginMessage, "Failed to log in. Please try again.", "error");
    }
  });

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          headers: { "X-Admin-Token": adminToken },
        }
      );
      const result = await response.json();

      if (response.ok) {
        showMessage(messageDiv, result.message, "success");
        signupForm.reset();
        await fetchActivities();
      } else {
        showMessage(messageDiv, result.detail || "An error occurred", "error");
      }

      setTimeout(() => messageDiv.classList.add("hidden"), 5000);
    } catch (error) {
      showMessage(messageDiv, "Failed to sign up. Please try again.", "error");
    }
  });

  checkAuthStatus();
});
