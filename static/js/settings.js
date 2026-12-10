const notificationSettingsButton =
    document.getElementById("notificationSettingsButton");

notificationSettingsButton.addEventListener("click", async () => {
    const permission = await Notification.requestPermission();

    if (permission === "granted") {
        notificationSettingsButton.textContent = "Notifications Enabled";
    } else {
        notificationSettingsButton.textContent = "Notifications Blocked";
    }
});

if (Notification.permission === "granted") {
    notificationSettingsButton.textContent = "Notifications Enabled";
} else if (Notification.permission === "denied") {
    notificationSettingsButton.textContent = "Notifications Blocked";
}
const locationButton = document.getElementById("locationSettingsButton");
if (navigator.permissions && navigator.geolocation) {
    navigator.permissions.query({ name: "geolocation" })
        .then(function (permissionStatus) {
            function updateLocationStatus() {
                locationButton.textContent =
                    permissionStatus.state === "granted"
                        ? "Location Enabled ✓"
                        : "Check Location";
            }

            updateLocationStatus();
            permissionStatus.onchange = updateLocationStatus;
        })
        .catch(function () {
            locationButton.textContent = "Check Location";
        });
}

locationButton.addEventListener("click", function () {
    if (!navigator.geolocation) {
        alert("Location is not supported on this device.");
        return;
    }

    locationButton.textContent = "Checking Location...";

    navigator.geolocation.getCurrentPosition(
        function (position) {
            locationButton.textContent = "Location Enabled ✓";
            alert("PhiloShield can access your location.");
        },
        function (error) {
            locationButton.textContent = "Check Location";
            alert("Location access was denied. Please allow location permission.");
        }
    );
});

const darkModeButton = document.getElementById("darkModeButton");

darkModeButton.addEventListener("click", function () {
    document.body.classList.toggle("dark-mode");

    if (document.body.classList.contains("dark-mode")) {
        darkModeButton.textContent = "Disable Dark Mode";
    } else {
        darkModeButton.textContent = "Enable Dark Mode";
    }
});
// Save Dark Mode preference
if (localStorage.getItem("philoDarkMode") === "enabled") {
    document.body.classList.add("dark-mode");
    darkModeButton.textContent = "Disable Dark Mode";
}

darkModeButton.addEventListener("click", function () {
    if (document.body.classList.contains("dark-mode")) {
        localStorage.setItem("philoDarkMode", "enabled");
    } else {
        localStorage.setItem("philoDarkMode", "disabled");
    }
});

// Daily Weather Notifications preference
const dailyWeatherToggle = document.getElementById("dailyWeatherToggle");

if (dailyWeatherToggle) {
    async function loadWeatherPreference() {
        dailyWeatherToggle.disabled = true;

        try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();

            if (!subscription) {
                dailyWeatherToggle.checked = false;
                return;
            }

            const response = await fetch("/api/get-daily-weather-preference", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    endpoint: subscription.endpoint
                })
            });

            if (!response.ok) {
                throw new Error("Could not load weather preference.");
            }

            const data = await response.json();
            dailyWeatherToggle.checked = data.enabled === true;

        } catch (error) {
            console.error("Weather preference error:", error);
            alert("Could not load your weather preference.");
        } finally {
            dailyWeatherToggle.disabled = false;
        }
    }

    loadWeatherPreference();
    dailyWeatherToggle.addEventListener("change", async function () {
        const enabled = dailyWeatherToggle.checked;
        dailyWeatherToggle.disabled = true;

        try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();

            if (!subscription) {
                throw new Error("Please enable push notifications first.");
            }

            const response = await fetch("/api/daily-weather-preference", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    enabled: enabled,
                    endpoint: subscription.endpoint
                })
            });

            if (!response.ok) {
                throw new Error("Could not save your weather preference.");
            }

        } catch (error) {
            dailyWeatherToggle.checked = !enabled;
            alert(error.message);
        } finally {
            dailyWeatherToggle.disabled = false;
        }
    });
}