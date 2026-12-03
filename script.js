const GOOGLE_CLIENT_ID = "997094095153-gdmup0mk25mens1us3n4g6vsmpohk0rb.apps.googleusercontent.com";
const GOOGLE_SCOPES = "https://www.googleapis.com/auth/calendar.readonly";

const firebaseConfig = {
  apiKey: "AIzaSyAgqz3C0hOgA3MoJHxq9mIRtidYMejxft0",
  authDomain: "group-scheduler-516321.firebaseapp.com",
  databaseURL: "https://group-scheduler-516321-default-rtdb.firebaseio.com",
  projectId: "group-scheduler-516321",
  storageBucket: "group-scheduler-516321.firebasestorage.app",
  messagingSenderId: "997094095153",
  appId: "1:997094095153:web:804585723a9118a22b1810",
  measurementId: "G-5DKJDGGPZN"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

let currentEvent = {
    name: "",
    duration: 1,
    rangeStart: "",
    rangeEnd: "",
    participants: []
};

let eventId = null;
let isParticipantView = false;
let eventRef = null;

const eventNameInput = document.getElementById("eventName");
const durationInput = document.getElementById("duration");
const rangeStartInput = document.getElementById("rangeStart");
const rangeEndInput = document.getElementById("rangeEnd");

const roleBadge = document.getElementById("roleBadge");
const eventCardTitle = document.getElementById("eventCardTitle");
const eventCardDesc = document.getElementById("eventCardDesc");
const newEventButton = document.getElementById("newEventButton");

const shareLinkInput = document.getElementById("shareLinkInput");
const shareLinkButton = document.getElementById("shareLinkButton");
const copyStatus = document.getElementById("copyStatus");

const personNameInput = document.getElementById("participants");
const googleImportCard = document.getElementById("googleImportCard");
const manualEntryCard = document.getElementById("manualEntryCard");
const manualEntryPanel = document.getElementById("manualEntryPanel");

const availabilityDateInput = document.getElementById("availabilityDate");
const startTimeInput = document.getElementById("startTime");
const endTimeInput = document.getElementById("endTime");
const addParticipantButton = document.getElementById("addParticipantButton");

const participantList = document.getElementById("participantList");
const participantCount = document.getElementById("participantCount");
const resultDiv = document.getElementById("result");

function generateEventId() {
    return Math.random().toString(36).substring(2, 10);
}

function buildParticipantLink() {
    const baseUrl = window.location.href.split("?")[0].split("#")[0];
    return `${baseUrl}?event=${eventId}&role=participant`;
}

function applyRoleUI() {
    const eventInputs = [eventNameInput, durationInput, rangeStartInput, rangeEndInput];

    if (isParticipantView) {
        eventInputs.forEach(input => {
            input.disabled = true;
            input.readOnly = true;
        });
        if (eventCardTitle) eventCardTitle.textContent = currentEvent.name || "Event Details";
        if (eventCardDesc) eventCardDesc.textContent = "Event details are locked by the organizer. Add your availability below — it syncs automatically.";
        if (roleBadge) {
            roleBadge.textContent = "Participant";
            roleBadge.className = "badge badge-neutral";
        }
    } else {
        eventInputs.forEach(input => {
            input.disabled = false;
            input.readOnly = false;
        });
        if (eventCardTitle) eventCardTitle.textContent = "Create an Event";
        if (eventCardDesc) eventCardDesc.textContent = "Enter the meeting details and share the link with your group.";
        if (roleBadge) {
            roleBadge.textContent = "Organizer";
            roleBadge.className = "badge badge-blue";
        }
    }
}

function initSession() {
    const params = new URLSearchParams(window.location.search);
    eventId = params.get("event");
    isParticipantView = params.get("role") === "participant";

    if (!eventId) {
        eventId = generateEventId();
        isParticipantView = false;
        const cleanUrl = `${window.location.pathname}?event=${eventId}`;
        window.history.replaceState(null, "", cleanUrl);
    }

    shareLinkInput.value = buildParticipantLink();
    applyRoleUI();
    connectToFirebaseEvent(eventId);
}

function connectToFirebaseEvent(id) {
    if (eventRef) eventRef.off();
    eventRef = db.ref("events/" + id);

    eventRef.on("value", (snapshot) => {
        const data = snapshot.val();
        if (data) {
            currentEvent = {
                name: data.name || "",
                duration: Number(data.duration) || 1,
                rangeStart: data.rangeStart || "",
                rangeEnd: data.rangeEnd || "",
                participants: Array.isArray(data.participants)
                    ? data.participants
                    : Object.values(data.participants || {})
            };

            if (document.activeElement !== eventNameInput) eventNameInput.value = currentEvent.name;
            if (document.activeElement !== durationInput) durationInput.value = currentEvent.duration;
            if (document.activeElement !== rangeStartInput) rangeStartInput.value = currentEvent.rangeStart;
            if (document.activeElement !== rangeEndInput) rangeEndInput.value = currentEvent.rangeEnd;

            applyRoleUI();
            renderAll();
        } else if (!isParticipantView) {
            saveEventDetailsToFirebase();
        }
    });
}

function saveEventDetailsToFirebase() {
    if (isParticipantView || !eventRef) return;

    currentEvent.name = eventNameInput.value.trim();
    currentEvent.duration = Number(durationInput.value) || 1;
    currentEvent.rangeStart = rangeStartInput.value;
    currentEvent.rangeEnd = rangeEndInput.value;

    eventRef.update({
        name: currentEvent.name,
        duration: currentEvent.duration,
        rangeStart: currentEvent.rangeStart,
        rangeEnd: currentEvent.rangeEnd
    });
}

[eventNameInput, durationInput, rangeStartInput, rangeEndInput].forEach(input => {
    input.addEventListener("input", () => {
        if (isParticipantView) return;
        saveEventDetailsToFirebase();
        calculateAndRenderBestTimes();
    });
});

shareLinkButton.addEventListener("click", () => {
    const participantURL = buildParticipantLink();
    shareLinkInput.value = participantURL;

    navigator.clipboard.writeText(participantURL).then(() => {
        copyStatus.textContent = "Live participant link copied! Updates will sync automatically.";
        copyStatus.style.color = "#1d4ed8";
        setTimeout(() => {
            copyStatus.textContent = "Send this link to everyone who needs to attend.";
            copyStatus.style.color = "#64748b";
        }, 3000);
    });
});

if (newEventButton) {
    newEventButton.addEventListener("click", () => {
        eventId = generateEventId();
        isParticipantView = false;
        currentEvent = { name: "", duration: 1, rangeStart: "", rangeEnd: "", participants: [] };

        eventNameInput.value = "";
        durationInput.value = 1;
        rangeStartInput.value = "";
        rangeEndInput.value = "";

        const cleanUrl = `${window.location.pathname}?event=${eventId}`;
        window.history.replaceState(null, "", cleanUrl);
        shareLinkInput.value = buildParticipantLink();

        applyRoleUI();
        connectToFirebaseEvent(eventId);
        renderAll();
    });
}

function addAvailabilitySlots(name, slots) {
    if (!eventRef) return;

    const updatedParticipants = [...currentEvent.participants];
    const existing = updatedParticipants.find(
        p => p.name.toLowerCase() === name.toLowerCase()
    );

    if (existing) {
        existing.availability = [...(existing.availability || []), ...slots];
    } else {
        updatedParticipants.push({ name, availability: [...slots] });
    }

    eventRef.child("participants").set(updatedParticipants)
        .catch((err) => {
            console.error("Firebase save error:", err);
            alert("Could not save to Firebase: " + err.message);
        });
}

manualEntryCard.addEventListener("click", () => {
    manualEntryCard.classList.add("active");
    googleImportCard.classList.remove("active");
    manualEntryPanel.style.display = "block";
});

addParticipantButton.addEventListener("click", () => {
    const name = personNameInput.value.trim();
    const date = availabilityDateInput.value;
    const startTime = startTimeInput.value;
    const endTime = endTimeInput.value;

    if (!name) {
        alert("Please enter your name first.");
        personNameInput.focus();
        return;
    }

    if (!date || !startTime || !endTime) {
        alert("Please fill in the date, start time, and end time.");
        return;
    }

    if (convertTimeToMinutes(endTime) <= convertTimeToMinutes(startTime)) {
        alert("End time must be after start time.");
        return;
    }

    addAvailabilitySlots(name, [{ date, startTime, endTime }]);

    startTimeInput.value = "";
    endTimeInput.value = "";
});

googleImportCard.addEventListener("click", () => {
    googleImportCard.classList.add("active");
    manualEntryCard.classList.remove("active");

    const name = personNameInput.value.trim();
    if (!name) {
        alert("Please enter your name first so your schedule is labeled.");
        personNameInput.focus();
        return;
    }

    if (window.location.protocol === "file:") {
        alert("Google Sign-In requires http://localhost. Open this via Live Server or a local server.");
        return;
    }

    if (!window.google || !google.accounts || !google.accounts.oauth2) {
        alert("Google Identity Services did not load. Check your internet connection or disable ad-blockers.");
        return;
    }

    const defaultStart = new Date();
    defaultStart.setHours(8, 0, 0, 0);

    const defaultEnd = new Date();
    defaultEnd.setDate(defaultEnd.getDate() + 7);
    defaultEnd.setHours(20, 0, 0, 0);

    const startBound = currentEvent.rangeStart ? new Date(currentEvent.rangeStart) : defaultStart;
    const endBound = currentEvent.rangeEnd ? new Date(currentEvent.rangeEnd) : defaultEnd;

    if (endBound <= startBound) {
        alert("Your 'Date Range End' must be later than 'Date Range Start'.");
        return;
    }

    const client = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: GOOGLE_SCOPES,
        error_callback: (err) => {
            alert("Google popup error: " + (err.message || err.type));
        },
        callback: async (tokenResponse) => {
            if (tokenResponse.error) {
                alert("Google sign-in error: " + (tokenResponse.error_description || tokenResponse.error));
                return;
            }

            const headers = { "Authorization": `Bearer ${tokenResponse.access_token}` };

            try {
                const calListRes = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList", { headers });
                const calListData = await calListRes.json();

                if (!calListRes.ok) {
                    throw new Error(calListData.error?.message || "Failed to load calendar list");
                }

                const ownedCalendars = (calListData.items || []).filter(
                    cal => cal.accessRole === "owner" && cal.selected !== false
                );

                const busySlots = [];

                for (const cal of ownedCalendars) {
                    const params = new URLSearchParams({
                        timeMin: startBound.toISOString(),
                        timeMax: endBound.toISOString(),
                        singleEvents: "true",
                        orderBy: "startTime"
                    });

                    const eventsRes = await fetch(
                        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events?${params}`,
                        { headers }
                    );
                    const eventsData = await eventsRes.json();

                    if (eventsRes.ok && eventsData.items) {
                        for (const ev of eventsData.items) {
                            if (ev.status === "cancelled") continue;
                            if (ev.transparency === "transparent") continue;

                            if (ev.start?.dateTime && ev.end?.dateTime) {
                                busySlots.push({
                                    start: ev.start.dateTime,
                                    end: ev.end.dateTime
                                });
                            }
                        }
                    }
                }

                const freeSlots = convertBusyToDailyFreeSlots(busySlots, startBound, endBound);

                if (freeSlots.length === 0) {
                    alert("No open availability windows found in your owned calendars for this date range.");
                    return;
                }

                addAvailabilitySlots(name, freeSlots);
                alert(`Imported ${freeSlots.length} open time blocks and synced them to the group!`);
            } catch (err) {
                console.error("Google Calendar Fetch Error:", err);
                alert("Google Calendar Error: " + err.message);
            }
        }
    });

    client.requestAccessToken({ prompt: "consent" });
});

function toLocalDateString(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function timestampToHHMM(ts) {
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

function convertBusyToDailyFreeSlots(busySlots, startBound, endBound) {
    const freeSlots = [];
    const cursor = new Date(startBound);
    cursor.setHours(0, 0, 0, 0);

    const endLimit = new Date(endBound);
    endLimit.setHours(23, 59, 59, 999);

    while (cursor <= endLimit) {
        const dateStr = toLocalDateString(cursor);
        const dayStart = new Date(`${dateStr}T08:00:00`).getTime();
        const dayEnd = new Date(`${dateStr}T20:00:00`).getTime();

        const dayBusy = busySlots
            .map(b => ({ start: new Date(b.start).getTime(), end: new Date(b.end).getTime() }))
            .filter(b => b.end > dayStart && b.start < dayEnd)
            .sort((a, b) => a.start - b.start);

        let pointer = dayStart;
        for (const busy of dayBusy) {
            if (busy.start > pointer) {
                freeSlots.push({
                    date: dateStr,
                    startTime: timestampToHHMM(pointer),
                    endTime: timestampToHHMM(Math.min(busy.start, dayEnd))
                });
            }
            pointer = Math.max(pointer, busy.end);
        }

        if (pointer < dayEnd) {
            freeSlots.push({
                date: dateStr,
                startTime: timestampToHHMM(pointer),
                endTime: timestampToHHMM(dayEnd)
            });
        }

        cursor.setDate(cursor.getDate() + 1);
    }

    return freeSlots;
}

function convertTimeToMinutes(time) {
    const [hour, minute] = time.split(":");
    return Number(hour) * 60 + Number(minute);
}

function convertMinutesToTime(minutes) {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    return String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
}

function formatTime(time) {
    const [hour, minute] = time.split(":");
    const date = new Date();
    date.setHours(Number(hour), Number(minute));
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function formatDayName(dateStr) {
    return new Date(dateStr + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });
}

function formatFullDate(dateStr) {
    return new Date(dateStr + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function findSharedAvailability() {
    const participants = currentEvent.participants;
    if (participants.length === 0) return [];

    const requiredMinutes = (Number(currentEvent.duration) || 1) * 60;
    const firstAvail = participants[0].availability || [];
    const dates = [...new Set(firstAvail.map(p => p.date))].sort();
    const validMeetings = [];

    for (const date of dates) {
        let sharedPeriods = [];

        for (let i = 0; i < participants.length; i++) {
            const dailyPeriods = (participants[i].availability || []).filter(p => p.date === date);
            if (dailyPeriods.length === 0) {
                sharedPeriods = [];
                break;
            }

            if (i === 0) {
                sharedPeriods = dailyPeriods.map(p => ({
                    start: convertTimeToMinutes(p.startTime),
                    end: convertTimeToMinutes(p.endTime)
                }));
            } else {
                const overlaps = [];
                for (const shared of sharedPeriods) {
                    for (const period of dailyPeriods) {
                        const start = Math.max(shared.start, convertTimeToMinutes(period.startTime));
                        const end = Math.min(shared.end, convertTimeToMinutes(period.endTime));
                        if (start < end) overlaps.push({ start, end });
                    }
                }
                sharedPeriods = overlaps;
            }
        }

        for (const period of sharedPeriods) {
            if (period.end - period.start >= requiredMinutes) {
                validMeetings.push({
                    date,
                    start: period.start,
                    end: period.start + requiredMinutes
                });
            }
        }
    }

    return validMeetings;
}

function calculateAndRenderBestTimes() {
    const participants = currentEvent.participants;

    if (participants.length === 0) {
        resultDiv.innerHTML = `<p class="empty-state">Add participants and availability above to see suggested times.</p>`;
        return;
    }

    const matches = findSharedAvailability();

    if (matches.length === 0) {
        resultDiv.innerHTML = `<p class="empty-state">No overlapping time found where everyone is available for ${currentEvent.duration} hour(s).</p>`;
        return;
    }

    const best = matches[0];
    const startFormatted = formatTime(convertMinutesToTime(best.start));
    const endFormatted = formatTime(convertMinutesToTime(best.end));

    let otherHTML = "";
    if (matches.length > 1) {
        const extra = matches.slice(1).map(m =>
            `<li>${formatDayName(m.date)} (${formatFullDate(m.date)}): ${formatTime(convertMinutesToTime(m.start))} &ndash; ${formatTime(convertMinutesToTime(m.end))}</li>`
        ).join("");
        otherHTML = `<div class="other-slots"><strong>Other matching windows:</strong><ul>${extra}</ul></div>`;
    }

    resultDiv.innerHTML = `
        <div class="suggested-box">
            <span class="micro-label">SUGGESTED MEETING TIME</span>
            <div class="suggested-time-big">${formatDayName(best.date)}, ${startFormatted}</div>
            <div class="suggested-range">${formatFullDate(best.date)} &bull; ${startFormatted} &ndash; ${endFormatted}</div>
            <div class="everyone-check">&#10004; Everyone is available</div>
            ${otherHTML}
        </div>
    `;
}

function displayParticipants() {
    const participants = currentEvent.participants;
    participantCount.textContent = participants.length +
        (participants.length === 1 ? " participant added" : " participants added");

    participantList.innerHTML = "";

    if (participants.length === 0) {
        participantList.innerHTML = `<li class="empty-state">No participants added yet.</li>`;
        return;
    }

    participants.forEach((participant, index) => {
        const listItem = document.createElement("li");
        listItem.className = "participant-item";

        const detailsDiv = document.createElement("div");
        detailsDiv.className = "participant-details";

        const nameTitle = document.createElement("strong");
        nameTitle.textContent = participant.name;
        detailsDiv.appendChild(nameTitle);

        for (const period of (participant.availability || [])) {
            const p = document.createElement("p");
            p.textContent = `${formatFullDate(period.date)} — ${formatTime(period.startTime)} to ${formatTime(period.endTime)}`;
            detailsDiv.appendChild(p);
        }

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "remove-btn";
        removeButton.textContent = "Remove";
        removeButton.addEventListener("click", () => {
            const updated = [...currentEvent.participants];
            updated.splice(index, 1);
            eventRef.child("participants").set(updated);
        });

        listItem.appendChild(detailsDiv);
        listItem.appendChild(removeButton);
        participantList.appendChild(listItem);
    });
}

function renderAll() {
    displayParticipants();
    calculateAndRenderBestTimes();
}

initSession();