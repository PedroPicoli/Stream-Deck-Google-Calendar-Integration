
let $plugin = null;
const CACHE_DURATION = 60000; // Default 60s

// Google API Configuration
const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

try {
    $plugin = {
        name: "googlecalendar",
        action1: new Action({
            default: {
                accessToken: "",
                refreshToken: "",
                clientId: "",
                clientSecret: "",
                expiryDate: 0,
                refreshRate: 60,
                lastUpdate: 0,
                enableAlerts: false,
                enableSound: false,
                soundVolume: 50,
                alertStartTime: 0,
                alertPulseState: false,
                alertEventIds: [],
                soundPlayed: false
            },

            async _willAppear(context) {
                // Clear title
                $websocket.setTitle(context.context, "");
                this.update(context);
            },

            async _willDisappear(context) {
                if (this.data[context] && this.data[context].timer) {
                    clearInterval(this.data[context].timer);
                }
            },

            async update(context) {
                const data = this.data[context.context];
                if (!data) return;

                if (data.timer) clearInterval(data.timer);

                // Check if in alert mode
                const isInAlert = data.enableAlerts && data.alertStartTime && (Date.now() - data.alertStartTime < 300000); // 5 minutes
                const refreshInterval = isInAlert ? 500 : (data.refreshRate || 60) * 1000; // 500ms during alert, normal otherwise

                data.timer = setInterval(() => this.update(context), refreshInterval);

                if (!data.refreshToken && !data.accessToken) {
                    $websocket.setTitle(context.context, "");
                    this.drawCanvas(context, "?", "?", false, "Auth");
                    return;
                }

                if (Date.now() >= data.expiryDate) {
                    const refreshed = await this.refreshAccessToken(context);
                    if (!refreshed) {
                        $websocket.setTitle(context.context, "");
                        this.drawCanvas(context, "!", "!", false, "Login");
                        return;
                    }
                }

                try {
                    const eventData = await this.fetchEvents(data.accessToken);
                    const tasks = await this.fetchTasks(data.accessToken);

                    // Check for alerts if enabled
                    if (data.enableAlerts) {
                        this.checkForAlerts(context, eventData.upcomingStarts, tasks);
                    }

                    // Toggle pulse state for animation
                    if (isInAlert) {
                        data.alertPulseState = !data.alertPulseState;
                    }

                    $websocket.setTitle(context.context, "");
                    this.drawCanvas(context, tasks.count, eventData.count, eventData.hasBirthday, null, isInAlert ? data.alertPulseState : false);
                } catch (e) {
                    // Silent failure
                }
            },

            async refreshAccessToken(context) {
                const data = this.data[context.context];
                if (!data.refreshToken || !data.clientId || !data.clientSecret) return false;

                try {
                    const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
                        method: "POST",
                        headers: { "Content-Type": "application/x-www-form-urlencoded" },
                        body: new URLSearchParams({
                            client_id: data.clientId,
                            client_secret: data.clientSecret,
                            refresh_token: data.refreshToken,
                            grant_type: "refresh_token"
                        })
                    });
                    const json = await response.json();
                    if (json.access_token) {
                        data.accessToken = json.access_token;
                        data.expiryDate = Date.now() + (json.expires_in * 1000) - 60000;
                        $websocket.setSettings(context.context, data);
                        return true;
                    }
                } catch (e) {
                    return false;
                }
                return false;
            },

            async fetchEvents(token) {
                if (!token) return { count: 0, hasBirthday: false, upcomingStarts: [] };

                const now = new Date();
                const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).toISOString();
                const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).toISOString();

                // Get List of Calendars
                const calListUrl = `https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader&access_token=${token}`;
                let calendarsToFetch = [];

                try {
                    const listRes = await fetch(calListUrl);
                    const listJson = await listRes.json();

                    if (listJson.items) {
                        calendarsToFetch = listJson.items.filter(c => {
                            return c.primary ||
                                c.summary.toLowerCase().includes('aniversário') ||
                                c.summary.toLowerCase().includes('aniversario') ||
                                c.summary.toLowerCase().includes('birthday') ||
                                c.id.includes('contacts@group.v.calendar.google.com') ||
                                c.id.includes('#contacts@group.v.calendar.google.com');
                        });
                    }
                } catch (e) {
                    calendarsToFetch.push({ id: 'primary' });
                }

                if (calendarsToFetch.length === 0) calendarsToFetch.push({ id: 'primary' });

                let totalEvents = 0;
                let hasBirthday = false;
                let upcomingStarts = [];

                // Fetch events from identified calendars
                for (const cal of calendarsToFetch) {
                    try {
                        const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events?timeMin=${startOfDay}&timeMax=${endOfDay}&singleEvents=true&access_token=${token}`;
                        const res = await fetch(url);
                        const json = await res.json();

                        if (json.items) {
                            const validEvents = json.items.filter(item => {
                                if (item.status === 'cancelled') return false;

                                // Filter out events that have already ended
                                if (item.end && item.end.dateTime) {
                                    const endTime = new Date(item.end.dateTime);
                                    if (endTime < now) return false;
                                }

                                // Check for birthday
                                const isBirthday = item.eventType === 'birthday' ||
                                    (item.summary && item.summary.toLowerCase().includes('birthday')) ||
                                    (item.summary && (item.summary.toLowerCase().includes('aniversário') || item.summary.toLowerCase().includes('aniversario'))) ||
                                    (cal.summary && (cal.summary.toLowerCase().includes('birthday') || cal.summary.toLowerCase().includes('aniversário'))) ||
                                    (cal.id && cal.id.includes('contacts@group.v.calendar.google.com'));

                                if (isBirthday) hasBirthday = true;

                                // Collect start times for non-birthday events with defined times
                                if (!isBirthday && item.start && item.start.dateTime) {
                                    upcomingStarts.push(new Date(item.start.dateTime));
                                }

                                if (item.eventType && item.eventType !== 'default' && item.eventType !== 'birthday') return false;
                                return true;
                            });
                            totalEvents += validEvents.length;
                        }
                    } catch (e) { }
                }

                return { count: totalEvents, hasBirthday: hasBirthday, upcomingStarts: upcomingStarts };
            },

            async fetchTasks(token) {
                let totalTasks = 0;
                const now = new Date();
                const todayStr = now.toISOString().split('T')[0];
                let taskStarts = [];

                try {
                    const listsUrl = `https://tasks.googleapis.com/tasks/v1/users/@me/lists?access_token=${token}`;
                    const listsRes = await fetch(listsUrl);
                    const listsJson = await listsRes.json();

                    if (listsJson.items && listsJson.items.length > 0) {
                        for (const list of listsJson.items) {
                            const tasksUrl = `https://tasks.googleapis.com/tasks/v1/lists/${list.id}/tasks?showCompleted=false&access_token=${token}`;
                            const tasksRes = await fetch(tasksUrl);
                            const tasksJson = await tasksRes.json();

                            if (tasksJson.items) {
                                const dueTasks = tasksJson.items.filter(t => {
                                    if (!t.due) return true;
                                    return t.due.split('T')[0] <= todayStr;
                                });
                                totalTasks += dueTasks.length;

                                // Collect task start times (if they have dateTime)
                                tasksJson.items.forEach(t => {
                                    if (t.due && t.due.includes('T')) {
                                        taskStarts.push(new Date(t.due));
                                    }
                                });
                            }
                        }
                    }
                } catch (e) { }
                return { count: totalTasks, starts: taskStarts };
            },

            checkForAlerts(context, eventStarts, tasksData) {
                const data = this.data[context.context];
                const now = Date.now();

                // Combine all start times
                const allStarts = [...eventStarts, ...tasksData.starts];

                // Check if any event/task is starting now
                const isStarting = allStarts.some(startTime => {
                    const diff = now - startTime.getTime();
                    return diff >= 0 && diff < 10000; // Started within last 10 seconds
                });

                // If currently in alert, check if the events still exist
                if (data.alertStartTime && (now - data.alertStartTime < 300000)) {
                    // Check if any of the original alert events are still present
                    const stillHasActiveEvents = allStarts.some(startTime => {
                        const diff = startTime.getTime() - data.alertStartTime;
                        return diff >= -60000 && diff <= 60000; // Events within 1 min of alert start
                    });

                    // Cancel alert if events were deleted
                    if (!stillHasActiveEvents) {
                        data.alertStartTime = 0;
                        data.alertPulseState = false;
                        data.soundPlayed = false;
                        $websocket.setSettings(context.context, data);
                        return;
                    }
                }

                // If starting and not already in alert, start alert
                if (isStarting && (!data.alertStartTime || (now - data.alertStartTime > 300000))) {
                    data.alertStartTime = now;
                    data.soundPlayed = false;
                    $websocket.setSettings(context.context, data);

                    // Play sound after 10 seconds delay
                    if (data.enableSound && !data.soundPlayed) {
                        setTimeout(() => {
                            this.playAlertSound(data.soundVolume);
                        }, 10000);
                        data.soundPlayed = true;
                        $websocket.setSettings(context.context, data);
                    }
                }

                // Clear alert after 5 minutes
                if (data.alertStartTime && (now - data.alertStartTime >= 300000)) {
                    data.alertStartTime = 0;
                    data.alertPulseState = false;
                    data.soundPlayed = false;
                    $websocket.setSettings(context.context, data);
                }
            },

            playAlertSound(volume = 50) {
                try {
                    const audio = new Audio('../static/sound/alarm.mp3');
                    audio.volume = volume / 100;
                    audio.play().catch(e => {
                        // Silent fail if audio can't play
                    });
                } catch (e) {
                    // Silent fail
                }
            },

            async drawCanvas(context, tasks, events, hasBirthday = false, statusText = null, isPulsing = false) {
                const canvas = document.createElement("canvas");
                canvas.width = 144;
                canvas.height = 144;
                const ctx = canvas.getContext("2d");

                // Background - Red if pulsing, dark otherwise
                ctx.fillStyle = isPulsing ? "#dc2626" : "#1a1a1a";
                ctx.fillRect(0, 0, 144, 144);

                if (statusText) {
                    ctx.fillStyle = "#fff";
                    ctx.font = "bold 30px Arial";
                    ctx.textAlign = "center";
                    ctx.fillText(statusText, 72, 80);
                    $websocket.setImage(context.context, canvas.toDataURL("image/png"));
                    return;
                }

                // Load icons
                const taskIcon = new Image();
                const eventIcon = new Image();
                taskIcon.src = "../static/img/task_icon.png";
                eventIcon.src = "../static/img/event_icon.png";

                await Promise.all([
                    new Promise(r => taskIcon.onload = r),
                    new Promise(r => eventIcon.onload = r)
                ]);

                // Apply pulsing effect - complete fade out when pulsing
                if (isPulsing) {
                    ctx.globalAlpha = 0.0; // Complete fade out
                } else {
                    ctx.globalAlpha = 1.0; // Full brightness
                }

                // Divider
                ctx.strokeStyle = "#444";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(72, 10);
                ctx.lineTo(72, 134);
                ctx.stroke();

                // Draw Icons
                ctx.drawImage(taskIcon, 16, 20, 40, 40);
                ctx.drawImage(eventIcon, 88, 20, 40, 40);

                // Draw Counters
                ctx.font = "bold 50px Arial";
                ctx.textAlign = "center";

                ctx.fillStyle = "#4ade80"; // Tasks (Green)
                ctx.fillText(tasks, 36, 110);

                // Events (Red if birthday, else Blue)
                ctx.fillStyle = hasBirthday ? "#ef4444" : "#60a5fa";
                ctx.fillText(events, 108, 110);

                // Reset alpha (already set above, but ensure it's back to normal)
                ctx.globalAlpha = 1.0;

                $websocket.setImage(context.context, canvas.toDataURL("image/png"));
            },

            sendToPlugin({ context, payload }) {
                const data = this.data[context];
                if (payload.type === "AuthCode") {
                    this.exchangeCode(context, payload.code, payload.clientId, payload.clientSecret);
                } else if (payload.type === "Logout") {
                    data.accessToken = "";
                    data.refreshToken = "";
                    data.expiryDate = 0;
                    $websocket.setSettings(context, data);
                    $websocket.sendToPropertyInspector(context, context, { type: "LoggedOut" });
                    this.drawCanvas({ context: context }, "?", "?", "Auth");
                } else if (payload.type === "UpdateSettings") {
                    if (payload.refreshRate) data.refreshRate = payload.refreshRate;
                    if (payload.clientId) data.clientId = payload.clientId;
                    if (payload.clientSecret) data.clientSecret = payload.clientSecret;
                    if (payload.enableAlerts !== undefined) data.enableAlerts = payload.enableAlerts;
                    if (payload.enableSound !== undefined) data.enableSound = payload.enableSound;
                    if (payload.soundVolume !== undefined) data.soundVolume = payload.soundVolume;
                    $websocket.setSettings(context, data);
                    this.update({ context: context });
                } else if (payload.type === "PreviewSound") {
                    this.playAlertSound(payload.volume || 50);
                }
            },

            async exchangeCode(context, code, clientId, clientSecret) {
                const data = this.data[context];
                data.clientId = clientId;
                data.clientSecret = clientSecret;

                try {
                    const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
                        method: "POST",
                        headers: { "Content-Type": "application/x-www-form-urlencoded" },
                        body: new URLSearchParams({
                            client_id: clientId,
                            client_secret: clientSecret,
                            code: code,
                            grant_type: "authorization_code",
                            redirect_uri: "https://google.com"
                        })
                    });
                    const json = await response.json();

                    if (json.access_token) {
                        data.accessToken = json.access_token;
                        data.refreshToken = json.refresh_token;
                        data.expiryDate = Date.now() + (json.expires_in * 1000) - 60000;
                        $websocket.setSettings(context, data);
                        $websocket.sendToPropertyInspector(context, context, { type: "AuthSuccess" });
                        this.update({ context: context });
                    } else {
                        $websocket.sendToPropertyInspector(context, context, { type: "AuthError", message: json.error_description || "Unknown Error" });
                    }
                } catch (e) {
                    // Fail silently
                }
            }
        })
    };
} catch (e) {
    // Fail silently
}
