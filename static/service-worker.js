const CACHE_NAME = "philoshield-v5";

const FILES_TO_CACHE = [
    "/",
    "/offline",
    "/firstaid",
    "/kit",
    "/family",
    "/contacts",
    "/medicalid",
    "/share",
    "/flashlight",
    "/sos",

    "/static/manifest.json",
    "/static/icons/icon-192.png",
    "/static/icons/icon-512.png",

    "/static/css/style.css",

    "/static/js/firstaid.js",
    "/static/js/kit.js",
    "/static/js/family.js",
    "/static/js/contacts.js",
    "/static/js/medicalid.js",
    "/static/js/share.js",
    "/static/js/flashlight.js",
    "/static/js/sos.js",

    "/static/audio/Alarm.mp3"
];


self.addEventListener("install", function (event) {
    self.skipWaiting();

    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(FILES_TO_CACHE);
        })
    );
});

self.addEventListener("activate", function (event) {
    event.waitUntil(
        caches.keys().then(function (cacheNames) {
            return Promise.all(
                cacheNames.map(function (cacheName) {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(function () {
            return self.clients.claim();
        })
    );
});


self.addEventListener("fetch", function (event) {

    // For pages: try the newest online version first.
    if (event.request.mode === "navigate") {
        event.respondWith(
            fetch(event.request)
                .then(function (response) {
                    return response;
                })
                .catch(function () {
                    return caches.match(event.request)
                        .then(function (cachedResponse) {
                            return cachedResponse || caches.match("/offline");
                        });
                })
        );

        return;
    }

    // For CSS, JS, icons, audio, etc.
    event.respondWith(
        caches.match(event.request)
            .then(function (cachedResponse) {
                return cachedResponse || fetch(event.request);
            })
    );
});


function saveLatestWeatherTimestamp(timestamp, save = false) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("PhiloShieldNotifications", 1);

        request.onupgradeneeded = function () {
            const db = request.result;

            if (!db.objectStoreNames.contains("settings")) {
                db.createObjectStore("settings");
            }
        };

        request.onsuccess = function () {
            const db = request.result;
            const transaction = db.transaction("settings", "readwrite");
            const store = transaction.objectStore("settings");

            let isNewer = false;
            const read = store.get("latestWeatherTimestamp");

            read.onsuccess = function () {
                const previous = read.result || 0;

                if (timestamp > previous) {
                    if (save) {
                        store.put(timestamp, "latestWeatherTimestamp");
                    }
                    isNewer = true;
                }
            };

            transaction.oncomplete = function () {
                db.close();
                resolve(isNewer);
            };

            transaction.onabort = function () {
                db.close();
                reject(transaction.error);
            };
        };

        request.onerror = function () {
            reject(request.error);
        };
    });
}

let weatherNotificationQueue = Promise.resolve();

self.addEventListener("push", function (event) {
    let data = {
        title: "PhiloShield Emergency Alert",
        body: "You have a new emergency notification."
    };

    if (event.data) {
        try {
            data = event.data.json();
        } catch (error) {
            data.body = event.data.text();
        }
    }

    const options = {
        body: data.body,
        icon: "/static/icons/icon-192.png",
        badge: "/static/icons/icon-192.png"
    };

    if (data.type === "weather") {
        options.tag = "philoshield-weather";
        options.renotify = true;
        options.timestamp = data.timestamp;
    }



    if (data.type !== "weather") {
        event.waitUntil(
            self.registration.showNotification(data.title, options)
        );
        return;
    }

    const task = weatherNotificationQueue.then(async () => {
        if (!Number.isFinite(data.timestamp)) {
            return;
        }

        try {
            const isNewer = await saveLatestWeatherTimestamp(
                data.timestamp, false
            );

            if (!isNewer) {
                return;
            }
        } catch (error) {
            console.error("Timestamp check failed:", error);
        }

        const existing = await self.registration.getNotifications({
            tag: "philoshield-weather"
        });

        if (existing.some(
            notification => notification.timestamp >= data.timestamp
        )) {
            return;
        }

        await self.registration.showNotification(data.title, options);

        try {
            await saveLatestWeatherTimestamp(data.timestamp, true);
        } catch (error) {
            console.error("Timestamp save failed:", error);
        }
    });

    weatherNotificationQueue = task.catch(error => {
        console.error("Weather notification error:", error);
    });

    event.waitUntil(weatherNotificationQueue);


});
