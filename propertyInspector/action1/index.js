// Property Inspector Logic

const authEndpoint = "https://accounts.google.com/o/oauth2/v2/auth";
const scopes = "https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/tasks.readonly";

let isConnected = false;

function updateUIState(connected) {
    isConnected = connected;
    document.getElementById('connectedState').classList.toggle('hidden', !connected);
    document.getElementById('disconnectedState').classList.toggle('hidden', connected);
}

window.onSettingsReceived = (settings) => {
    if (settings.clientId) document.getElementById('clientId').value = settings.clientId;
    if (settings.clientSecret) document.getElementById('clientSecret').value = settings.clientSecret;
    if (settings.refreshRate) {
        document.getElementById('refreshRate').value = settings.refreshRate;
        document.getElementById('refreshRateConnected').value = settings.refreshRate;
    }
    if (settings.enableAlerts !== undefined) {
        document.getElementById('enableAlerts').checked = settings.enableAlerts;
        document.getElementById('enableAlertsConnected').checked = settings.enableAlerts;
    }
    if (settings.enableSound !== undefined) {
        document.getElementById('enableSound').checked = settings.enableSound;
        document.getElementById('enableSoundConnected').checked = settings.enableSound;
    }
    if (settings.soundVolume !== undefined) {
        document.getElementById('soundVolume').value = settings.soundVolume;
        document.getElementById('soundVolumeConnected').value = settings.soundVolume;
        document.getElementById('volumeValue').textContent = settings.soundVolume;
        document.getElementById('volumeValueConnected').textContent = settings.soundVolume;
    }

    // Check if connected
    if (settings.accessToken && settings.refreshToken) {
        updateUIState(true);
    } else {
        updateUIState(false);
    }
}

document.getElementById('btnAuth').addEventListener('click', () => {
    const clientId = document.getElementById('clientId').value;
    if (!clientId) {
        setStatus("Please enter Client ID first!", "error");
        return;
    }

    const url = `${authEndpoint}?client_id=${clientId}&redirect_uri=https://google.com&response_type=code&scope=${scopes}&access_type=offline&prompt=consent`;

    // Show URL for user to copy
    document.getElementById('urlContainer').classList.remove('hidden');
    document.getElementById('loginUrl').value = url;
    document.getElementById('loginUrl').select();
    try { document.execCommand("copy"); } catch (e) { }

    setStatus("Link copied! Open in Chrome/Edge and get the code.", "warning");
});

document.getElementById('btnConnect').addEventListener('click', () => {
    const code = document.getElementById('authCode').value;
    const clientId = document.getElementById('clientId').value;
    const clientSecret = document.getElementById('clientSecret').value;

    if (!code || !clientId || !clientSecret) {
        setStatus("Please fill all fields!", "error");
        return;
    }

    $websocket.sendToPlugin({
        type: "AuthCode",
        code: code,
        clientId: clientId,
        clientSecret: clientSecret
    });

    setStatus("Exchanging code...", "warning");
});

document.getElementById('btnLogout').addEventListener('click', () => {
    $websocket.sendToPlugin({ type: "Logout" });
    updateUIState(false);
    document.getElementById('authCode').value = "";
    document.getElementById('urlContainer').classList.add('hidden');
    setStatus("Logged out. Enter credentials to reconnect.", "info");
});

document.getElementById('refreshRate').addEventListener('change', save);
document.getElementById('refreshRateConnected').addEventListener('change', () => {
    document.getElementById('refreshRate').value = document.getElementById('refreshRateConnected').value;
    save();
});
document.getElementById('clientId').addEventListener('change', save);
document.getElementById('clientSecret').addEventListener('change', save);
document.getElementById('enableAlerts').addEventListener('change', save);
document.getElementById('enableAlertsConnected').addEventListener('change', () => {
    document.getElementById('enableAlerts').checked = document.getElementById('enableAlertsConnected').checked;
    save();
});
document.getElementById('enableSound').addEventListener('change', save);
document.getElementById('enableSoundConnected').addEventListener('change', () => {
    document.getElementById('enableSound').checked = document.getElementById('enableSoundConnected').checked;
    save();
});
document.getElementById('soundVolume').addEventListener('input', (e) => {
    document.getElementById('volumeValue').textContent = e.target.value;
    save();
});
document.getElementById('soundVolumeConnected').addEventListener('input', (e) => {
    document.getElementById('volumeValueConnected').textContent = e.target.value;
    document.getElementById('soundVolume').value = e.target.value;
    document.getElementById('volumeValue').textContent = e.target.value;
    save();
});
document.getElementById('btnPreviewSound').addEventListener('click', () => {
    const volume = document.getElementById('soundVolume').value;
    $websocket.sendToPlugin({ type: "PreviewSound", volume: parseInt(volume) });
});
document.getElementById('btnPreviewSoundConnected').addEventListener('click', () => {
    const volume = document.getElementById('soundVolumeConnected').value;
    $websocket.sendToPlugin({ type: "PreviewSound", volume: parseInt(volume) });
});

function save() {
    const payload = {
        refreshRate: document.getElementById('refreshRate').value,
        clientId: document.getElementById('clientId').value,
        clientSecret: document.getElementById('clientSecret').value,
        enableAlerts: document.getElementById('enableAlerts').checked,
        enableSound: document.getElementById('enableSound').checked,
        soundVolume: parseInt(document.getElementById('soundVolume').value),
        type: "UpdateSettings"
    };
    $websocket.saveData(payload);
    $websocket.sendToPlugin(payload);
}

function setStatus(msg, type) {
    const el = document.getElementById('statusMsg');
    if (el) {
        el.innerText = msg;
        el.className = 'status ' + (type || 'info');
    }
}

// Listen for plugin messages
window.onPluginMessage = (payload) => {
    if (payload.type === "AuthSuccess") {
        updateUIState(true);
    } else if (payload.type === "AuthError") {
        setStatus("Error: " + payload.message, "error");
    } else if (payload.type === "LoggedOut") {
        updateUIState(false);
    }
};
