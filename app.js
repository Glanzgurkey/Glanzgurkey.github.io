const hour = new Date().getHours();
const greeting = document.getElementById("greeting");
const STORAGE_KEY = "hausverwaltung-einstellungen-v1";

function loadSavedState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch (error) {
    return null;
  }
}

let savedState = loadSavedState();

function saveState() {
  const devices = [...document.querySelectorAll("#devicesGrid .device-card")].map((card) => {
    const button = card.querySelector(".power-switch");
    const name = card.dataset.device || card.querySelector("strong")?.textContent || "";
    const room = card.querySelector("small")?.textContent?.split(" · ")[0] || "Wohnzimmer";
    return {
      name,
      room,
      category: card.dataset.category || "sonstiges",
      on: button?.getAttribute("aria-checked") === "true",
      bluetoothId: card.dataset.bluetoothId || ""
    };
  });

  const rooms = [...document.querySelectorAll("#allRoomsGrid .all-room-card")].slice(6).map((card) => ({
    name: card.querySelector("h3")?.textContent || ""
  })).filter((room) => room.name);

  const tasks = [...document.querySelectorAll("#taskList .task-item")].map((task) => ({
    name: task.querySelector("strong")?.textContent || "",
    area: task.querySelector("small")?.textContent || "",
    completed: task.querySelector("input")?.checked || false
  })).filter((task) => task.name);

  const activeView = document.querySelector(".nav-item.active")?.dataset.view || "overview";
  const activeOnly = document.getElementById("filterButton")?.dataset.activeOnly === "true";

  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    version: 1,
    devices,
    rooms,
    tasks,
    activeView,
    activeOnly
  }));
}

if (hour < 11) greeting.textContent = "Guten Morgen";
else if (hour < 17) greeting.textContent = "Guten Tag";
else greeting.textContent = "Guten Abend";

const toast = document.getElementById("toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
    document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
    button.classList.add("active");
    document.getElementById(`${button.dataset.view}View`).classList.add("active");
    saveState();
  });
});

document.querySelectorAll(".power-switch").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".device-card");
    const isOn = button.getAttribute("aria-checked") === "true";
    button.setAttribute("aria-checked", String(!isOn));
    card.classList.toggle("on", !isOn);

    const name = card.dataset.device;
    const status = card.querySelector("small");
    if (!isOn) {
      status.textContent = status.textContent.replace(/ · Aus$/, "") + " · Aktiv";
    } else {
      status.textContent = status.textContent.replace(/ · Aktiv$/, "") + " · Aus";
    }
    saveState();
    showToast(`${name} wurde ${isOn ? "ausgeschaltet" : "eingeschaltet"}`);
  });
});

document.querySelectorAll(".room-card").forEach((card) => {
  card.addEventListener("click", () => showToast(`${card.dataset.room} ausgewählt`));
});

const modalBackdrop = document.getElementById("modalBackdrop");
const roomForm = document.getElementById("roomForm");
const roomName = document.getElementById("roomName");

document.getElementById("addRoomButton").addEventListener("click", () => {
  modalBackdrop.hidden = false;
  roomName.focus();
});

document.getElementById("modalClose").addEventListener("click", () => {
  modalBackdrop.hidden = true;
});

modalBackdrop.addEventListener("click", (event) => {
  if (event.target === modalBackdrop) modalBackdrop.hidden = true;
});

roomForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = roomName.value.trim();
  if (!name) return;

  const room = document.createElement("button");
  room.className = "room-card";
  room.type = "button";
  room.dataset.room = name;
  room.innerHTML = `
    <span class="room-icon kitchen-icon">
      <svg viewBox="0 0 48 48"><rect x="9" y="13" width="30" height="23" rx="3"/><path d="M9 29h30M24 13v16"/></svg>
    </span>
    <span class="room-copy"><strong>${escapeHtml(name)}</strong><small>0 Geräte</small></span>
    <span class="room-status"><i></i> --°</span>
  `;
  room.addEventListener("click", () => showToast(`${name} ausgewählt`));
  document.getElementById("roomsGrid").appendChild(room);

  const allRoom = document.createElement("article");
  allRoom.className = "all-room-card";
  allRoom.innerHTML = `
    <header>
      <span class="room-icon kitchen-icon">
        <svg viewBox="0 0 48 48"><rect x="9" y="13" width="30" height="23" rx="3"/><path d="M9 29h30M24 13v16"/></svg>
      </span>
      <span class="room-temperature">--°</span>
    </header>
    <div class="all-room-copy"><h3>${escapeHtml(name)}</h3><p>0 Geräte · 0 aktiv</p></div>
    <div class="room-device-dots inactive" aria-label="Keine aktiven Geräte"></div>
  `;
  allRoom.addEventListener("click", () => showToast(`${name} ausgewählt`));
  document.getElementById("allRoomsGrid").appendChild(allRoom);

  roomForm.reset();
  modalBackdrop.hidden = true;
  saveState();
  showToast(`Raum "${name}" wurde hinzugefügt`);
});

document.getElementById("addRoomViewButton").addEventListener("click", () => {
  modalBackdrop.hidden = false;
  roomName.focus();
});

const deviceModalBackdrop = document.getElementById("deviceModalBackdrop");
const deviceForm = document.getElementById("deviceForm");
const deviceName = document.getElementById("deviceName");
const bluetoothScanButton = document.getElementById("bluetoothScanButton");
const bluetoothStatus = document.getElementById("bluetoothStatus");
let selectedBluetoothDevice = null;

document.getElementById("addDeviceButton").addEventListener("click", () => {
  deviceModalBackdrop.hidden = false;
  deviceName.focus();
});

document.getElementById("deviceModalClose").addEventListener("click", () => {
  deviceModalBackdrop.hidden = true;
});

deviceModalBackdrop.addEventListener("click", (event) => {
  if (event.target === deviceModalBackdrop) deviceModalBackdrop.hidden = true;
});

bluetoothScanButton.addEventListener("click", async () => {
  if (!("bluetooth" in navigator)) {
    bluetoothStatus.textContent = "Bluetooth wird von diesem Browser nicht unterstützt. Verwende Chrome oder Edge.";
    showToast("Dieser Browser unterstützt kein Web-Bluetooth");
    return;
  }

  bluetoothScanButton.disabled = true;
  bluetoothStatus.textContent = "Suche nach Bluetooth-Geräten...";

  try {
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ["generic_access", "device_information", "battery_service"]
    });

    selectedBluetoothDevice = device;
    deviceName.value = device.name || "Bluetooth-Gerät";
    bluetoothStatus.textContent = `Gefunden: ${device.name || "Unbenannt"} - Verbindung wird hergestellt...`;

    try {
      await device.gatt.connect();
      bluetoothStatus.textContent = `Verbunden: ${device.name || "Unbenannt"}`;
    } catch (connectionError) {
      bluetoothStatus.textContent = `Gefunden, aber GATT-Verbindung fehlgeschlagen: ${connectionError.message || "Unbekannter Fehler"}`;
    }

    showToast(`${device.name || "Bluetooth-Gerät"} wurde gefunden`);

    device.addEventListener("gattserverdisconnected", () => {
      bluetoothStatus.textContent = `${device.name || "Bluetooth-Gerät"} wurde getrennt.`;
      selectedBluetoothDevice = null;
    });
  } catch (error) {
    if (error.name === "NotFoundError") {
      bluetoothStatus.textContent = "Keine Auswahl getroffen.";
    } else {
      bluetoothStatus.textContent = `Bluetooth-Fehler: ${error.message || "Verbindung fehlgeschlagen"}`;
    }
  } finally {
    bluetoothScanButton.disabled = false;
  }
});

deviceForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = deviceName.value.trim();
  if (!name) return;

  const room = document.getElementById("deviceRoom").value;
  const category = document.getElementById("deviceCategory").value;
  const card = document.createElement("article");
  card.className = "device-card";
  card.dataset.device = name;
  card.dataset.category = category;
  card.dataset.bluetoothId = selectedBluetoothDevice?.id || "";
  card.innerHTML = `
    <header>
      <span class="device-icon"><svg viewBox="0 0 24 24"><path d="M12 3v18M5 12h14M7 7h10M7 17h10"/></svg></span>
      <button class="power-switch" type="button" role="switch" aria-checked="false" aria-label="${escapeHtml(name)} ein-/ausschalten"><span></span></button>
    </header>
    <div class="device-info"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(room)} · ${selectedBluetoothDevice ? "Bluetooth verbunden" : "Aus"}</small></div>
  `;

  card.querySelector(".power-switch").addEventListener("click", (switchEvent) => {
    const button = switchEvent.currentTarget;
    const isOn = button.getAttribute("aria-checked") === "true";
    button.setAttribute("aria-checked", String(!isOn));
    card.classList.toggle("on", !isOn);
    card.querySelector("small").textContent = `${room} · ${isOn ? "Aus" : "Aktiv"}`;
    showToast(`${name} wurde ${isOn ? "ausgeschaltet" : "eingeschaltet"}`);
  });

  document.getElementById("devicesGrid").appendChild(card);
  deviceForm.reset();
  deviceModalBackdrop.hidden = true;
  selectedBluetoothDevice = null;
  bluetoothStatus.textContent = "Bluetooth wird erst nach Auswahl eines Geräts aktiviert.";
  saveState();
  showToast(`Gerät "${name}" wurde hinzugefügt`);
});

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.getElementById("filterButton").addEventListener("click", (event) => {
  const cards = [...document.querySelectorAll(".device-card")];
  const activeOnly = event.currentTarget.dataset.activeOnly !== "true";
  event.currentTarget.dataset.activeOnly = String(activeOnly);
  event.currentTarget.setAttribute("aria-expanded", String(activeOnly));
  event.currentTarget.childNodes[0].textContent = activeOnly ? "Aktiv " : "Alle ";

  cards.forEach((card) => {
    card.style.display = activeOnly && !card.classList.contains("on") ? "none" : "";
  });
  saveState();
});

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskArea = document.getElementById("taskArea");
const taskList = document.getElementById("taskList");

function updateTaskProgress() {
  const tasks = [...taskList.querySelectorAll(".task-item")];
  const completed = tasks.filter((task) => task.querySelector("input").checked).length;
  const percentage = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;

  document.getElementById("taskCompletedCount").textContent = completed;
  document.getElementById("taskTotalCount").textContent = tasks.length;
  document.getElementById("taskProgressBar").style.width = `${percentage}%`;
}

function bindTaskItem(task) {
  const checkbox = task.querySelector("input");
  checkbox.addEventListener("change", () => {
    task.classList.toggle("completed", checkbox.checked);
    updateTaskProgress();
    saveState();
  });

  task.querySelector(".task-delete").addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    task.remove();
    updateTaskProgress();
    saveState();
  });
}

taskList.querySelectorAll(".task-item").forEach(bindTaskItem);

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = taskInput.value.trim();
  if (!name) return;

  const task = document.createElement("label");
  task.className = "task-item";
  task.innerHTML = `
    <input type="checkbox" />
    <span class="task-check" aria-hidden="true"></span>
    <span class="task-copy"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(taskArea.value)}</small></span>
    <button class="task-delete" type="button" aria-label="Aufgabe löschen">×</button>
  `;
  bindTaskItem(task);
  taskList.appendChild(task);
  taskForm.reset();
  taskInput.focus();
  updateTaskProgress();
  saveState();
  showToast(`Aufgabe "${name}" wurde hinzugefügt`);
});

document.getElementById("clearCompletedTasks").addEventListener("click", () => {
  taskList.querySelectorAll(".task-item.completed").forEach((task) => task.remove());
  updateTaskProgress();
  saveState();
  showToast("Erledigte Aufgaben wurden entfernt");
});

updateTaskProgress();

function bindRestoredDeviceSwitch(card) {
  card.querySelector(".power-switch").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const isOn = button.getAttribute("aria-checked") === "true";
    button.setAttribute("aria-checked", String(!isOn));
    card.classList.toggle("on", !isOn);
    const room = card.dataset.room || card.querySelector("small")?.textContent?.split(" · ")[0] || "Wohnzimmer";
    card.querySelector("small").textContent = `${room} · ${isOn ? "Aus" : "Aktiv"}`;
    saveState();
    showToast(`${card.dataset.device} wurde ${isOn ? "ausgeschaltet" : "eingeschaltet"}`);
  });
}

function restoreSavedState() {
  if (!savedState) {
    saveState();
    return;
  }

  if (Array.isArray(savedState.devices)) {
    savedState.devices.forEach((device) => {
      let card = [...document.querySelectorAll("#devicesGrid .device-card")]
        .find((item) => item.dataset.device === device.name);

      if (!card) {
        card = document.createElement("article");
        card.className = "device-card";
        card.dataset.device = device.name;
        card.dataset.category = device.category || "sonstiges";
        card.dataset.bluetoothId = device.bluetoothId || "";
        card.dataset.room = device.room || "Wohnzimmer";
        card.innerHTML = `
          <header>
            <span class="device-icon"><svg viewBox="0 0 24 24"><path d="M12 3v18M5 12h14M7 7h10M7 17h10"/></svg></span>
            <button class="power-switch" type="button" role="switch" aria-checked="${device.on ? "true" : "false"}" aria-label="${escapeHtml(device.name)} ein-/ausschalten"><span></span></button>
          </header>
          <div class="device-info"><strong>${escapeHtml(device.name)}</strong><small>${escapeHtml(device.room || "Wohnzimmer")} · ${device.on ? "Aktiv" : "Aus"}</small></div>
        `;
        document.getElementById("devicesGrid").appendChild(card);
        bindRestoredDeviceSwitch(card);
      } else {
        card.dataset.bluetoothId = device.bluetoothId || "";
        card.dataset.room = device.room || "Wohnzimmer";
        const button = card.querySelector(".power-switch");
        button.setAttribute("aria-checked", device.on ? "true" : "false");
        card.classList.toggle("on", Boolean(device.on));
        card.querySelector("small").textContent = `${device.room || "Wohnzimmer"} · ${device.on ? "Aktiv" : "Aus"}`;
      }
    });
  }

  if (Array.isArray(savedState.rooms)) {
    savedState.rooms.forEach((room) => {
      const name = room.name?.trim();
      if (!name) return;

      const existingOverview = [...document.querySelectorAll("#roomsGrid .room-card")]
        .some((card) => card.dataset.room === name);
      if (!existingOverview) {
        const overviewRoom = document.createElement("button");
        overviewRoom.className = "room-card";
        overviewRoom.type = "button";
        overviewRoom.dataset.room = name;
        overviewRoom.innerHTML = `
          <span class="room-icon kitchen-icon"><svg viewBox="0 0 48 48"><rect x="9" y="13" width="30" height="23" rx="3"/><path d="M9 29h30M24 13v16"/></svg></span>
          <span class="room-copy"><strong>${escapeHtml(name)}</strong><small>0 Geräte</small></span>
          <span class="room-status"><i></i> --°</span>
        `;
        overviewRoom.addEventListener("click", () => showToast(`${name} ausgewählt`));
        document.getElementById("roomsGrid").appendChild(overviewRoom);

        const allRoom = document.createElement("article");
        allRoom.className = "all-room-card";
        allRoom.innerHTML = `
          <header><span class="room-icon kitchen-icon"><svg viewBox="0 0 48 48"><rect x="9" y="13" width="30" height="23" rx="3"/><path d="M9 29h30M24 13v16"/></svg></span><span class="room-temperature">--°</span></header>
          <div class="all-room-copy"><h3>${escapeHtml(name)}</h3><p>0 Geräte · 0 aktiv</p></div>
          <div class="room-device-dots inactive" aria-label="Keine aktiven Geräte"></div>
        `;
        allRoom.addEventListener("click", () => showToast(`${name} ausgewählt`));
        document.getElementById("allRoomsGrid").appendChild(allRoom);
      }
    });
  }

  if (Array.isArray(savedState.tasks)) {
    taskList.replaceChildren();
    savedState.tasks.forEach((savedTask) => {
      const task = document.createElement("label");
      task.className = `task-item${savedTask.completed ? " completed" : ""}`;
      task.innerHTML = `
        <input type="checkbox"${savedTask.completed ? " checked" : ""} />
        <span class="task-check" aria-hidden="true"></span>
        <span class="task-copy"><strong>${escapeHtml(savedTask.name)}</strong><small>${escapeHtml(savedTask.area)}</small></span>
        <button class="task-delete" type="button" aria-label="Aufgabe löschen">×</button>
      `;
      bindTaskItem(task);
      taskList.appendChild(task);
    });
  }

  if (savedState.activeView) {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
    document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
    const navButton = document.querySelector(`.nav-item[data-view="${savedState.activeView}"]`);
    const view = document.getElementById(`${savedState.activeView}View`);
    if (navButton) navButton.classList.add("active");
    if (view) view.classList.add("active");
  }

  if (savedState.activeOnly) {
    const filterButton = document.getElementById("filterButton");
    filterButton.dataset.activeOnly = "true";
    filterButton.childNodes[0].textContent = "Aktiv ";
    document.querySelectorAll("#devicesGrid .device-card").forEach((card) => {
      card.style.display = card.classList.contains("on") ? "" : "none";
    });
  }

  updateTaskProgress();
}

restoreSavedState();
