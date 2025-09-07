// --- CONSTANTS AND STATE MANAGEMENT ---
const BASIRHAT_COORDS = [22.6622, 88.8870];
let currentUser = null;
let civilianReportedIds = [];
let currentOfficerId = 'OFC-101';
let simulationInterval = null;
let caseHistorySearchTerm = '';
let caseHistoryCurrentPage = 1;
const CASES_PER_PAGE = 5;

// --- SIMULATED BACKEND/DATABASE ---
const database = {
    users: {
        'admin@spt.com': { password: 'admin', role: 'admin', name: 'Admin User' },
        'civilian@test.com': { password: 'user', role: 'civilian', name: 'Civilian User' },
        'ofc101@spt.com': { password: 'password101', role: 'officer', id: 'OFC-101', name: 'Officer A. Kumar' },
        'ofc102@spt.com': { password: 'password102', role: 'officer', id: 'OFC-102', name: 'Officer B. Singh' },
        'ofc103@spt.com': { password: 'password103', role: 'officer', id: 'OFC-103', name: 'Officer C. Das' }
    },
    incidents: [],
    officers: {
        'OFC-101': { id: 'OFC-101', lat: BASIRHAT_COORDS[0] + 0.01, lng: BASIRHAT_COORDS[1] + 0.01, assignedIncidentId: null, onDuty: false, sosActive: false },
        'OFC-102': { id: 'OFC-102', lat: BASIRHAT_COORDS[0] - 0.01, lng: BASIRHAT_COORDS[1] - 0.01, assignedIncidentId: null, onDuty: false, sosActive: false },
        'OFC-103': { id: 'OFC-103', lat: BASIRHAT_COORDS[0] + 0.005, lng: BASIRHAT_COORDS[1] - 0.015, assignedIncidentId: null, onDuty: false, sosActive: false }
    },
    activityLog: [],
    incidentCounter: 1,
    officerCounter: 104
};

// --- DATA PERSISTENCE ---
function saveDatabaseToStorage() {
    try {
        localStorage.setItem('spt_users', JSON.stringify(database.users));
        localStorage.setItem('spt_incidents', JSON.stringify(database.incidents));
        localStorage.setItem('spt_incidentCounter', database.incidentCounter);
        localStorage.setItem('spt_activityLog', JSON.stringify(database.activityLog));
        localStorage.setItem('spt_officers', JSON.stringify(database.officers)); // <-- ADD THIS
        localStorage.setItem('spt_officerCounter', database.officerCounter); // <-- ADD THIS
    } catch (e) {
        console.error("Could not save data to localStorage", e);
    }
}
function loadDatabaseFromStorage() {
    try {
        const storedUsers = localStorage.getItem('spt_users');
        if (storedUsers) {
            database.users = JSON.parse(storedUsers);
        } else {
            saveDatabaseToStorage();
        }

        const storedIncidents = localStorage.getItem('spt_incidents');
        if (storedIncidents) {
            database.incidents = JSON.parse(storedIncidents).map(inc => ({...inc, timestamp: new Date(inc.timestamp), assignmentTime: inc.assignmentTime ? new Date(inc.assignmentTime) : null}));
        }
        const storedCounter = localStorage.getItem('spt_incidentCounter');
        if (storedCounter) {
            database.incidentCounter = parseInt(storedCounter);
        }
        const storedLog = localStorage.getItem('spt_activityLog');
        if (storedLog) {
            database.activityLog = JSON.parse(storedLog);
        }
        const storedOfficers = localStorage.getItem('spt_officers');
        if (storedOfficers) {
            database.officers = JSON.parse(storedOfficers);
        }
        const storedOfficerCounter = localStorage.getItem('spt_officerCounter');
        if (storedOfficerCounter) {
            database.officerCounter = parseInt(storedOfficerCounter);
        }
    } catch (e) {
        console.error("Could not load data from localStorage", e);
        database.incidents = [];
        database.activityLog = [];
    }
}

// --- MAP ICONS ---
const incidentIcon = L.icon({ iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI0VGNjM2MyI+PHBhdGggZD0iTTEyIDJDNi44MiAyIDIgNi44MiAyIDEyczQuODIgMTAgMTAgMTAgMTAtNC44MiAxMC0xMFMxNy4xOCAyIDEyIDJ6bTEgMTVoLTJ2LTJoMnYyem0wLTRoLTJWN2gydjZ6Ii8+PC9zdmc+', iconSize: [32, 32], iconAnchor: [16, 32], popupAnchor: [0, -32] });
const officerIcon = L.icon({ 
    iconUrl: 'data:image/svg+xml;base64,PHN2ZyBmaWxsPSIjNjBhNWZhIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiIgdmlld0JveD0iMCAwIDMyIDMyIj48Y2lyY2xlIGN4PSIxNiIgY3k9IjEwIiByPSI2Ii8+PHJlY3QgeD0iMTIiIHk9IjE4IiB3aWR0aD0iOCIgaGVpZ2h0PSIxMiIvPjwvc3ZnPg==', 
    iconSize: [38, 38], iconAnchor: [19, 38], popupAnchor: [0, -38] });
const sosIcon = L.icon({ iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2ZmZmZmZiI+PHBhdGggZD0iTTEyIDJDNi44MiAyIDIgNi44MiAyIDEyczQuODIgMTAgMTAgMTAgMTAtNC44MiAxMC0xMFMxNy4xOCAyIDEyIDJ6bTEgMTVoLTJ2LTJoMnYyem0wLTRoLTJWN2gydjZ6Ii8+PC9zdmc+', iconSize: [24, 24], iconAnchor: [12, 24], popupAnchor: [0, -24] });

// --- UI ELEMENTS ---
const loginView = document.getElementById('login-view'), signupView = document.getElementById('signup-view'), appView = document.getElementById('app-view');
const loginBtn = document.getElementById('login-btn'), logoutBtn = document.getElementById('logout-btn'), signupBtn = document.getElementById('signup-btn');
const showSignupLink = document.getElementById('show-signup-link');
const showLoginLink = document.getElementById('show-login-link');
const emailInput = document.getElementById('email'), passwordInput = document.getElementById('password'), loginErrorEl = document.getElementById('login-error');
const welcomeMessage = document.getElementById('welcome-message'), viewSwitcher = document.getElementById('view-switcher');
const views = { civilian: document.getElementById('civilian-view'), admin: document.getElementById('admin-view'), officer: document.getElementById('officer-view') };
const buttons = { civilian: document.getElementById('civilian-btn'), admin: document.getElementById('admin-btn'), officer: document.getElementById('officer-btn') };
const themeToggle = document.getElementById('theme-toggle');
const sunIcon = document.getElementById('theme-icon-sun');
const moonIcon = document.getElementById('theme-icon-moon');
const notificationBanner = document.getElementById('notification-banner');

let civilianMap, adminMap, officerMap, mapMarkers = {};

// --- HELPER FUNCTIONS ---
function calculateETA(latlng1, latlng2) {
    const distanceInMeters = latlng1.distanceTo(latlng2);
    const averageSpeedKmh = 40;
    const averageSpeedMps = (averageSpeedKmh * 1000) / 3600;
    const timeInSeconds = distanceInMeters / averageSpeedMps;
    const timeInMinutes = Math.ceil(timeInSeconds / 60);

    if (timeInMinutes < 1) return "Arriving now";
    if (timeInMinutes === 1) return "Approx. 1 min";
    return `Approx. ${timeInMinutes} mins`;
}

function getPriority(type) {
    switch(type.toLowerCase()) {
        case 'fire':
        case 'theft/robbery':
            return 'High';
        case 'accident':
            return 'Medium';
        default:
            return 'Low';
    }
}

function formatTime(seconds) {
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
}

function logActivity(message, level = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    database.activityLog.unshift({ message, level, timestamp });
    if (database.activityLog.length > 50) database.activityLog.pop();
    saveDatabaseToStorage();
}

function showNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
    }
}

// --- THEME MANAGEMENT ---
function applyTheme(theme) {
    if (theme === 'dark') {
        document.documentElement.classList.add('dark');
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
    } else {
        document.documentElement.classList.remove('dark');
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
    }
}

themeToggle.addEventListener('click', () => {
    const newTheme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    localStorage.setItem('spt_theme', newTheme);
    applyTheme(newTheme);
});

// --- LOGIN/SIGNUP LOGIC ---
function handleSignup() {
    const nameInput = document.getElementById('signup-name');
    const emailInput = document.getElementById('signup-email');
    const passwordInput = document.getElementById('signup-password');
    const signupErrorEl = document.getElementById('signup-error');

    const name = nameInput.value.trim();
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!name || !email || !password) {
        signupErrorEl.textContent = 'All fields are required.';
        return;
    }

    if (database.users[email]) {
        signupErrorEl.textContent = 'An account with this email already exists.';
        return;
    }

    database.users[email] = { password: password, role: 'civilian', name: name };
    saveDatabaseToStorage();
    
    currentUser = database.users[email];
    signupErrorEl.textContent = '';
    signupView.style.display = 'none';
    appView.style.display = 'block';
    initializeAppForRole(currentUser.role);
}

loginBtn.addEventListener('click', () => {
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const user = database.users[email];

    if (user && user.password === password) {
        currentUser = user;
        loginErrorEl.textContent = '';
        loginView.style.display = 'none';
        appView.style.display = 'block';
        initializeAppForRole(user.role);
    } else {
        loginErrorEl.textContent = 'Invalid email or password.';
    }
});

logoutBtn.addEventListener('click', () => {
    currentUser = null;
    civilianReportedIds = [];
    clearInterval(simulationInterval);
    simulationInterval = null;
    
    if(adminMap) adminMap.remove();
    if(civilianMap) civilianMap.remove();
    if(officerMap) officerMap.remove();
    adminMap = null;
    civilianMap = null;
    officerMap = null;
    mapMarkers = {};

    appView.style.display = 'none';
    loginView.style.display = 'block';
    signupView.style.display = 'none';
    emailInput.value = '';
    passwordInput.value = '';
});

// --- APP INITIALIZATION ---
function initializeAppForRole(role) {
    welcomeMessage.textContent = `Welcome, ${currentUser.name}!`;
    
    Object.values(buttons).forEach(btn => btn.style.display = 'none');
    if (role === 'admin') buttons.admin.style.display = 'block';
    else if (role === 'civilian') buttons.civilian.style.display = 'block';
    else if (role === 'officer') buttons.officer.style.display = 'block';
    
    if ('Notification' in window) {
        if (Notification.permission === 'default') {
            notificationBanner.classList.remove('hidden');
            document.getElementById('enable-notifications-btn').onclick = () => {
                Notification.requestPermission().then(permission => {
                    if (permission === 'granted') {
                        notificationBanner.classList.add('hidden');
                        showNotification('Notifications Enabled', 'You will now receive alerts.');
                    }
                });
            };
        }
    }


    createViewContent();
    switchView(role);
    
    if (!simulationInterval) {
        simulationInterval = setInterval(mainLoop, 2000);
    }
}

function mainLoop(){
    if (!currentUser) return;
    Object.keys(database.officers).forEach(id => simulateOfficerMovement(id));

    if (views.admin.classList.contains('active')) refreshAdminView();
    if (views.civilian.classList.contains('active')) refreshCivilianView();
    if (views.officer.classList.contains('active')) refreshOfficerView();
}

// --- VIEW SWITCHING AND DYNAMIC CONTENT CREATION ---
function switchView(viewName) {
    Object.values(views).forEach(v => v.classList.remove('active'));
    Object.values(buttons).forEach(b => b.classList.remove('active', 'bg-white', 'text-gray-800', 'text-white', 'hover:bg-gray-600'));
    
    views[viewName].classList.add('active');
    
    Object.entries(buttons).forEach(([name, btn]) => {
        if(btn.style.display !== 'none') {
            if (name === viewName) {
                btn.classList.add('active', 'bg-white', 'text-gray-800');
            } else {
                btn.classList.add('text-white', 'hover:bg-gray-600');
            }
        }
    });

    if (viewName === 'admin') initAdminView();
    if (viewName === 'officer') initOfficerView();
}

function createViewContent() {
    views.civilian.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div class="space-y-6">
                <div class="p-4 bg-red-100 dark:bg-red-900/20 border-l-4 border-red-500 text-red-700 dark:text-red-300 rounded-r-lg">
                    <p class="font-bold">Emergency Contact</p>
                    <p>In case of immediate danger, please call: <a href="tel:112" class="font-bold text-red-800 dark:text-red-200 underline">112</a></p>
                </div>
                <div id="my-reports-section" class="hidden card p-4 rounded-lg">
                    <h3 class="text-xl font-semibold mb-3" style="color: var(--primary-color);">My Reported Incidents</h3>
                    <div id="my-reports-list" class="space-y-3 max-h-48 overflow-y-auto pr-2"></div>
                </div>
                <div class="card p-4 rounded-lg">
                    <h2 class="text-2xl font-semibold mb-4" style="color: var(--primary-color);">Report a New Incident</h2>
                    <div id="report-form-section" class="space-y-4">
                        <div><label for="incident-type" class="block text-sm font-medium text-secondary">Type</label><select id="incident-type" class="mt-1 block w-full rounded-md shadow-sm"><option>Accident</option><option>Theft/Robbery</option><option>Fire</option><option>Other</option></select></div>
                        <div><label for="description" class="block text-sm font-medium text-secondary">Description</label><textarea id="description" rows="3" class="mt-1 block w-full rounded-md shadow-sm" placeholder="e.g., Car crash..."></textarea></div>
                        <div><label for="phone-number" class="block text-sm font-medium text-secondary">Phone Number</label><input id="phone-number" type="tel" class="mt-1 block w-full rounded-md shadow-sm" placeholder="Your 10-digit mobile number"></div>
                        <div class="flex items-center">
                            <input id="anonymous-report" type="checkbox" class="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500">
                            <label for="anonymous-report" class="ml-2 block text-sm text-secondary">Report Anonymously</label>
                        </div>
                        <div>
                            <label for="incident-media" class="block text-sm font-medium text-secondary">Attach Media (Image/Video)</label>
                            <input id="incident-media" type="file" accept="image/*,video/*" class="mt-1 block w-full rounded-md shadow-sm">
                        </div>
                        <button id="submit-report-btn" class="w-full bg-blue-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-blue-700">Report Incident</button>
                        <div id="civilian-status" class="mt-4 text-center text-tertiary"></div>
                    </div>
                </div>
            </div>
            <div>
                <h2 class="text-2xl font-semibold mb-4" style="color: var(--primary-color);">Live Tracking Map</h2>
                <div id="civilian-map-placeholder" class="rounded-lg h-[350px] md:h-[450px] bg-gray-50 dark:bg-gray-800/50 flex items-center justify-center text-tertiary"><p>Submit a report to see live tracking.</p></div>
                <div id="civilian-map" class="hidden"></div>
            </div>
        </div>`;
    
    views.officer.innerHTML = `
        <div>
            <div class="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-4">
                <h2 class="text-2xl font-semibold" style="color: var(--primary-color);">Officer Dashboard</h2>
                <div class="w-full sm:w-auto flex items-center justify-between">
                    <button id="sos-btn" class="bg-red-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 flex items-center space-x-2">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                        <span>SOS</span>
                    </button>
                    <div id="officer-selector-container" class="flex items-center space-x-2">
                        <label for="officer-select" class="text-sm font-medium text-secondary">Simulate:</label>
                        <select id="officer-select" class="rounded-md shadow-sm text-sm"></select>
                    </div>
                </div>
            </div>
            <div class="flex items-center justify-center space-x-3 p-3 card rounded-lg shadow-sm mb-6">
                <span id="duty-status-label" class="text-lg font-bold text-gray-500 dark:text-gray-400">OFF DUTY</span>
                <label for="duty-toggle" class="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" id="duty-toggle" class="sr-only peer">
                    <div class="w-14 h-7 bg-gray-200 dark:bg-gray-600 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-green-500"></div>
                </label>
                <span class="text-lg font-bold text-green-600 dark:text-green-400">ON DUTY</span>
            </div>
            <div id="officer-incident-view" class="hidden grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div id="officer-incident-details" class="space-y-4"></div>
                <div>
                    <h3 class="font-bold text-lg mb-2" style="color: var(--primary-color);">Route Map</h3>
                    <div id="officer-map"></div>
                </div>
            </div>
            <div id="officer-standby-view" class="text-center p-10 card rounded-lg">
                <svg class="mx-auto h-12 w-12 text-tertiary" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <h3 class="mt-2 text-lg font-medium text-secondary">On Standby</h3>
                <p class="mt-1 text-sm text-tertiary">Waiting for incident assignment.</p>
            </div>
        </div>`;

    document.getElementById('submit-report-btn').addEventListener('click', handleReportSubmission);
}

document.getElementById('submit-incident-btn').onclick = async function() {
    const type = document.getElementById('incident-type').value;
    const desc = document.getElementById('incident-description').value;
    const mediaInput = document.getElementById('incident-media');
    if (!type || !desc || !mediaInput.files.length) {
        document.getElementById('report-status').textContent = "All fields and a media file are required.";
        return;
    }
    const mediaFile = mediaInput.files[0];
    const mediaData = await readFileAsBase64(mediaFile);
    // Save incident to database (implement your logic here)
    // ...
    document.getElementById('report-status').textContent = "Incident submitted!";
};
function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function handleReportSubmission() {
    const civilianStatusEl = document.getElementById('civilian-status');
    const phoneInput = document.getElementById('phone-number');
    const anonymousCheckbox = document.getElementById('anonymous-report');
    const mediaInput = document.getElementById('incident-media');
    const phoneNumber = phoneInput.value.trim();

    if (!/^\d{10}$/.test(phoneNumber)) {
        civilianStatusEl.innerHTML = `<span class="font-bold text-red-600">Please enter a valid 10-digit phone number.</span>`;
        phoneInput.focus();
        return;
    }

    if (!mediaInput.files || mediaInput.files.length === 0) {
        alert("Please attach a supporting document (image or video).");
        return;
    }
    const mediaFile = mediaInput.files[0];
    const mediaFileData = await readFileAsBase64(mediaFile);

    civilianStatusEl.textContent = 'Getting your location...';
    navigator.geolocation.getCurrentPosition(position => {
        const incidentType = document.getElementById('incident-type').value;
        const newIncident = {
            id: database.incidentCounter++,
            type: incidentType,
            description: document.getElementById('description').value,
            phone: phoneNumber,
            anonymous: anonymousCheckbox.checked,
            lat: position.coords.latitude, lng: position.coords.longitude, 
            timestamp: new Date(), 
            assignmentTime: null,
            status: 'pending',
            priority: getPriority(incidentType),
            log: [`Report filed at ${new Date().toLocaleTimeString()}`],
            backupRequested: false,
            mediaFileName: mediaFile.name,
            mediaFileType: mediaFile.type,
            mediaFileData // <-- store base64 data
        };
        database.incidents.push(newIncident);
        civilianReportedIds.push(newIncident.id);
        logActivity(`Incident #${newIncident.id} (${newIncident.type}) reported.`, newIncident.priority);
        if (newIncident.priority === 'High') {
            showNotification('High Priority Alert!', `New incident #${newIncident.id} (${newIncident.type}) requires immediate attention.`);
        }
        saveDatabaseToStorage();
        setTimeout(() => {
            civilianStatusEl.innerHTML = `<span class="font-bold text-green-600">✔ Report #${newIncident.id} submitted!</span>`;
            document.getElementById('description').value = '';
            phoneInput.value = '';
            anonymousCheckbox.checked = false;
            mediaInput.value = '';
            refreshCivilianView();
        }, 1000);
    }, () => { civilianStatusEl.textContent = '❌ Could not get location.'; });
}

function refreshCivilianView() {
    if (civilianReportedIds.length === 0) return;
    document.getElementById('my-reports-section').classList.remove('hidden');
    document.getElementById('civilian-map-placeholder').classList.add('hidden');
    document.getElementById('civilian-map').classList.remove('hidden');

    if (!civilianMap) {
        civilianMap = L.map('civilian-map').setView(BASIRHAT_COORDS, 14);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(civilianMap);
    }
    
    const myReportsList = document.getElementById('my-reports-list');
    myReportsList.innerHTML = civilianReportedIds.map(id => {
        const inc = database.incidents.find(i => i.id === id);
        if (!inc) return '';
        const officer = Object.values(database.officers).find(o => o.assignedIncidentId === id);
        let statusText = `Status: <span class="font-semibold ${inc.status === 'resolved' ? 'text-blue-600' : 'text-yellow-600'}">${inc.status.charAt(0).toUpperCase() + inc.status.slice(1)}</span>`;
        if (officer && inc.status === 'assigned') {
            const eta = calculateETA(L.latLng(officer.lat, officer.lng), L.latLng(inc.lat, inc.lng));
            statusText = `Status: <span class="font-semibold text-green-600">Officer ${officer.id} responding</span><br>ETA: <span class="font-bold">${eta}</span>`;
        }
        let feedbackForm = '';
        if (inc.status === 'resolved' && !inc.feedback) {
            feedbackForm = `
                <div id="incident-feedback-form-${inc.id}" class="mt-2">
                    <label for="incident-feedback-${inc.id}" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Please confirm resolution or provide feedback
                    </label>
                    <textarea id="incident-feedback-${inc.id}" rows="2" class="block w-full text-sm p-2 rounded-md shadow-sm bg-gray-50 dark:bg-gray-700"></textarea>
                    <button class="submit-feedback-btn mt-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700" data-id="${inc.id}">
                        Submit Feedback
                    </button>
                </div>
            `;
        }
        return `<div class="p-2 card rounded-md text-sm">
            <p class="font-bold text-primary">Incident #${inc.id} - ${inc.type}</p>
            <p>${statusText}</p>
            ${feedbackForm}
        </div>`;
    }).join('');

    // Add event listeners for feedback buttons
    document.querySelectorAll('.submit-feedback-btn').forEach(btn => {
        btn.onclick = function() {
            const id = parseInt(btn.dataset.id);
            const inc = database.incidents.find(i => i.id === id);
            const feedback = document.getElementById(`incident-feedback-${id}`).value.trim();
            if (!feedback) {
                alert("Please enter your feedback or confirmation.");
                return;
            }
            inc.feedback = feedback;
            saveDatabaseToStorage();
            alert("Thank you for your feedback!");
            refreshCivilianView();
        };
    });

    let allMarkers = [];
    if (!mapMarkers.civilian) mapMarkers.civilian = {};
    civilianReportedIds.forEach(id => {
        const inc = database.incidents.find(i => i.id === id);
        if (!inc) return;
        if (!mapMarkers.civilian[id]) {
            mapMarkers.civilian[id] = L.marker([inc.lat, inc.lng], { icon: incidentIcon }).addTo(civilianMap).bindPopup(`<b>Your Report #${inc.id}</b>`);
        }
        allMarkers.push(mapMarkers.civilian[id]);

        const officer = Object.values(database.officers).find(o => o.assignedIncidentId === id);
        if (officer && inc.status === 'assigned') {
            const officerMarkerId = `officer-${officer.id}`;
            if (!mapMarkers.civilian[officerMarkerId]) {
                mapMarkers.civilian[officerMarkerId] = L.marker([officer.lat, officer.lng], { icon: officerIcon }).addTo(civilianMap).bindPopup(`<b>Officer ${officer.id}</b>`);
            }
            mapMarkers.civilian[officerMarkerId].setLatLng([officer.lat, officer.lng]);
            allMarkers.push(mapMarkers.civilian[officerMarkerId]);
        }
    });
    if (allMarkers.length > 0) civilianMap.fitBounds(L.featureGroup(allMarkers).getBounds().pad(0.5));
}

function initAdminView() {
    if (!adminMap) {
        adminMap = L.map('admin-map').setView(BASIRHAT_COORDS, 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(adminMap);
    }
    document.getElementById('add-officer-btn').addEventListener('click', handleAddOfficer);
    
    const reportMonthSelect = document.getElementById('report-month');
    const reportYearSelect = document.getElementById('report-year');
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    reportMonthSelect.innerHTML = months.map((month, index) => `<option value="${index}">${month}</option>`).join('');
    
    const currentYear = 2025;
    let yearOptions = '';
    for (let i = currentYear; i >= currentYear - 5; i--) {
        yearOptions += `<option value="${i}">${i}</option>`;
    }
    reportYearSelect.innerHTML = yearOptions;
    reportMonthSelect.value = 8; // September
    reportYearSelect.value = 2025;

    document.getElementById('generate-report-btn').addEventListener('click', generateCrimeReport);
    document.getElementById('case-history-search').addEventListener('keyup', (e) => {
        caseHistorySearchTerm = e.target.value.toLowerCase();
        caseHistoryCurrentPage = 1;
        renderCaseHistory();
    });
    
    const resetBtn = document.getElementById('reset-data-btn');
    const resetStatus = document.getElementById('reset-data-status');
    if (resetBtn) {
        resetBtn.onclick = () => {
            if (confirm("Are you sure you want to reset ALL data? This cannot be undone.")) {
                clearAllSPTData();
                resetStatus.textContent = "✅ All data has been reset. Reloading...";
                setTimeout(() => window.location.reload(), 1200);
            }
        };
    }

    refreshAdminView();
}

function generateCrimeReport() {
    const month = parseInt(document.getElementById('report-month').value);
    const year = parseInt(document.getElementById('report-year').value);
    const reportOutput = document.getElementById('report-output');
    
    const filteredIncidents = database.incidents.filter(inc => {
        const incidentDate = new Date(inc.timestamp);
        return incidentDate.getMonth() === month && incidentDate.getFullYear() === year;
    });

    if (filteredIncidents.length === 0) {
        reportOutput.innerHTML = `<p class="text-tertiary text-center">No incidents recorded for this month.</p>`;
        return;
    }

    const summary = {
        total: filteredIncidents.length,
        types: {}
    };

    filteredIncidents.forEach(inc => {
        summary.types[inc.type] = (summary.types[inc.type] || 0) + 1;
    });
    
    let reportHTML = `<h5 class="font-bold mb-1 text-secondary">Report for ${document.getElementById('report-month').options[month].text} ${year}</h5>`;
    reportHTML += `<p><b>Total Incidents:</b> ${summary.total}</p>`;
    reportHTML += `<ul class="list-disc pl-5 mt-1 text-tertiary">`;
    for (const type in summary.types) {
        reportHTML += `<li>${type}: ${summary.types[type]}</li>`;
    }
    reportHTML += `</ul>`;
    reportOutput.innerHTML = reportHTML;
}

function handleAddOfficer() {
    const name = document.getElementById('new-officer-name').value;
    const email = document.getElementById('new-officer-email').value;
    const password = document.getElementById('new-officer-password').value;
    const statusEl = document.getElementById('add-officer-status');
    if (!name || !email || !password) {
        statusEl.textContent = 'All fields are required.'; statusEl.style.color = 'red'; return;
    }
    if (database.users[email]) {
        statusEl.textContent = 'Email already exists.'; statusEl.style.color = 'red'; return;
    }
    const newId = `OFC-${database.officerCounter++}`;
    database.users[email] = { password, role: 'officer', id: newId, name };
    database.officers[newId] = { id: newId, lat: BASIRHAT_COORDS[0] + (Math.random() - 0.5) * 0.05, lng: BASIRHAT_COORDS[1] + (Math.random() - 0.5) * 0.05, assignedIncidentId: null, onDuty: false, sosActive: false };
    logActivity(`New officer '${name}' (${newId}) created.`);
    statusEl.textContent = `Officer ${name} created!`; statusEl.style.color = 'green';
    document.getElementById('new-officer-name').value = ''; document.getElementById('new-officer-email').value = ''; document.getElementById('new-officer-password').value = '';
    refreshAdminView();
    if (document.getElementById('officer-select')) initOfficerView();
}

function renderCaseHistory() {
    const tbody = document.getElementById('case-history-tbody');
    const paginationEl = document.getElementById('case-history-pagination');
    if (!tbody || !paginationEl) return;

    const filteredIncidents = database.incidents.filter(inc => 
        inc.id.toString().includes(caseHistorySearchTerm) ||
        inc.type.toLowerCase().includes(caseHistorySearchTerm) ||
        inc.phone.includes(caseHistorySearchTerm)
    ).reverse();

    const totalPages = Math.ceil(filteredIncidents.length / CASES_PER_PAGE);
    const startIndex = (caseHistoryCurrentPage - 1) * CASES_PER_PAGE;
    const paginatedIncidents = filteredIncidents.slice(startIndex, startIndex + CASES_PER_PAGE);

    tbody.innerHTML = paginatedIncidents.map(inc => {
        const assignedOfficer = Object.values(database.officers).find(o => o.assignedIncidentId === inc.id);
        const statusClass = inc.status === 'resolved' ? 'text-blue-500' : (inc.status === 'assigned' ? 'text-green-500' : 'text-yellow-500');
        return `
            <tr class="border-b" style="border-color: var(--border-color);">
                <td class="px-6 py-4 font-medium text-primary">#${inc.id}</td>
                <td class="px-6 py-4">${inc.type}</td>
                <td class="px-6 py-4">${new Date(inc.timestamp).toLocaleDateString()}</td>
                <td class="px-6 py-4">${inc.anonymous ? 'Anonymous' : inc.phone}</td>
                <td class="px-6 py-4"><span class="font-semibold ${statusClass}">${inc.status.charAt(0).toUpperCase() + inc.status.slice(1)}</span></td>
                <td class="px-6 py-4">${assignedOfficer ? assignedOfficer.id : 'N/A'}</td>
            </tr>
        `;
    }).join('');
    
    if (paginatedIncidents.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-tertiary">No matching records found.</td></tr>`;
    }

    paginationEl.innerHTML = `
        <button id="prev-page-btn" class="text-sm bg-gray-200 dark:bg-gray-700 text-secondary py-1 px-3 rounded hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed" ${caseHistoryCurrentPage === 1 ? 'disabled' : ''}>Previous</button>
        <span class="text-sm text-tertiary">Page ${caseHistoryCurrentPage} of ${totalPages > 0 ? totalPages : 1}</span>
        <button id="next-page-btn" class="text-sm bg-gray-200 dark:bg-gray-700 text-secondary py-1 px-3 rounded hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed" ${caseHistoryCurrentPage >= totalPages ? 'disabled' : ''}>Next</button>
    `;

    document.getElementById('prev-page-btn').addEventListener('click', () => {
        if (caseHistoryCurrentPage > 1) {
            caseHistoryCurrentPage--;
            renderCaseHistory();
        }
    });
    document.getElementById('next-page-btn').addEventListener('click', () => {
        if (caseHistoryCurrentPage < totalPages) {
            caseHistoryCurrentPage++;
            renderCaseHistory();
        }
    });
}


function refreshAdminView() {
    try {
        const incidentListEl = document.getElementById('incident-list');
        if (incidentListEl) {
            const pendingIncidents = database.incidents.filter(i => i.status === 'pending');
            incidentListEl.innerHTML = pendingIncidents.length > 0 ? pendingIncidents.map(inc => `<div class="p-3 card rounded-lg"><p class="font-bold text-primary">Incident #${inc.id} - ${inc.type}</p><p class="text-sm text-secondary">${inc.description}</p><p class="text-sm font-semibold">Contact: ${inc.anonymous ? 'Anonymous' : inc.phone}</p><button class="assign-btn w-full text-sm mt-2 bg-blue-500 text-white py-1 rounded" data-incident-id="${inc.id}">Assign Officer</button></div>`).join('') : `<p class="text-tertiary">No new incidents.</p>`;
        }
    } catch (error) {
        console.error("Error updating admin text panels:", error);
    }

    try {
        if(!mapMarkers.admin) mapMarkers.admin = {};
         database.incidents.forEach(inc => {
            const content = `<b>Incident #${inc.id}</b> (${inc.type})<br>Status: ${inc.status}<br><b>Contact: ${inc.anonymous ? 'Anonymous' : inc.phone}</b>`;
            const marker = mapMarkers.admin[inc.id];
            if (!marker) { 
                mapMarkers.admin[inc.id] = L.marker([inc.lat, inc.lng], { icon: incidentIcon, opacity: inc.status === 'resolved' ? 0.5 : 1.0 }).addTo(adminMap).bindPopup(content); 
            } else { 
                marker.getPopup().setContent(content); 
                marker.setOpacity(inc.status === 'resolved' ? 0.5 : 1.0); 
            }
            
            if (mapMarkers.admin[inc.id] && mapMarkers.admin[inc.id].getElement()) {
                const markerElement = mapMarkers.admin[inc.id].getElement();
                if (inc.backupRequested && inc.status === 'assigned') {
                    L.DomUtil.addClass(markerElement, 'pulsing-marker');
                } else {
                    L.DomUtil.removeClass(markerElement, 'pulsing-marker');
                }
            }
        });

        Object.values(database.officers).forEach(off => {
            const user = Object.values(database.users).find(u => u.id === off.id);
            if (!user) return; // Safety check for missing user data
            const markerId = `officer-${off.id}`;
            const isOnDuty = off.onDuty;
            let popupContent = `<b>${user.name} (${off.id})</b><br>Status: <span class="${isOnDuty ? 'text-green-600' : 'text-gray-500'} font-bold">${isOnDuty ? 'On Duty' : 'Off Duty'}</span>`;

            const routeLineId = `route-${off.id}`;
            if (off.assignedIncidentId) {
                const incident = database.incidents.find(i => i.id === off.assignedIncidentId);
                popupContent = `<b>${user.name} (${off.id})</b><br>Responding to #${off.assignedIncidentId}`;
                if (incident) {
                    const officerLatLng = L.latLng(off.lat, off.lng);
                    const incidentLatLng = L.latLng(incident.lat, incident.lng);
                    const eta = calculateETA(officerLatLng, incidentLatLng);
                    popupContent += `<br><b>ETA: ${eta}</b>`;

                    if (!mapMarkers.admin[routeLineId]) {
                        mapMarkers.admin[routeLineId] = L.polyline([officerLatLng, incidentLatLng], { color: '#3f51b5', dashArray: '5, 10' }).addTo(adminMap);
                    } else {
                        mapMarkers.admin[routeLineId].setLatLngs([officerLatLng, incidentLatLng]);
                    }
                }
            } else {
                if (mapMarkers.admin[routeLineId]) {
                    mapMarkers.admin[routeLineId].remove();
                    delete mapMarkers.admin[routeLineId];
                }
            }
            
            const officerMarker = mapMarkers.admin[markerId];
            if (!officerMarker) { 
                mapMarkers.admin[markerId] = L.marker([off.lat, off.lng], { icon: officerIcon, opacity: isOnDuty ? 1.0 : 0.4 }).addTo(adminMap).bindPopup(popupContent);
            } else { 
                officerMarker.setLatLng([off.lat, off.lng]).setOpacity(isOnDuty ? 1.0 : 0.4).getPopup().setContent(popupContent); 
            }
            
            if (mapMarkers.admin[markerId] && mapMarkers.admin[markerId].getElement()) {
                const officerMarkerElement = mapMarkers.admin[markerId].getElement();
                if (off.sosActive) {
                    L.DomUtil.addClass(officerMarkerElement, 'sos-marker');
                } else {
                    L.DomUtil.removeClass(officerMarkerElement, 'sos-marker');
                }
            }
        });
    } catch (error) {
        console.error("Error updating admin map markers:", error);
    }
    
    try {
        document.querySelectorAll('.assign-btn').forEach(btn => {
            if (!btn.listener) {
                btn.listener = true;
                btn.addEventListener('click', (e) => {
                    const incidentId = parseInt(e.target.dataset.incidentId);
                    const availableOfficer = Object.values(database.officers).find(o => !o.assignedIncidentId && o.onDuty);
                    if (availableOfficer) {
                        const incident = database.incidents.find(i => i.id === incidentId)
                        incident.status = 'assigned';
                        incident.assignmentTime = new Date();
                        availableOfficer.assignedIncidentId = incidentId;
                        logActivity(`Admin assigned ${availableOfficer.id} to Incident #${incidentId}.`);
                        showNotification(`New Assignment: Incident #${incidentId}`, `You have been assigned to a ${incident.type} case.`);
                        saveDatabaseToStorage();
                        refreshAdminView();
                    } else { alert("No 'On Duty' officers are available!"); }
                });
            }
        });
        renderCaseHistory();
    } catch (error) {
        console.error("Error updating admin actions/history:", error);
    }

    // --- FIX: Update Live Activity Feed ---
    try {
        const activityFeedEl = document.getElementById('activity-feed');
        if (activityFeedEl) {
            activityFeedEl.innerHTML = database.activityLog.slice(0, 30).map(log =>
                `<div class="p-2 rounded ${log.level === 'High' ? 'bg-red-100 text-red-700' : log.level === 'Medium' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-700'}">
                    <span class="font-bold">${log.timestamp}</span>: ${log.message}
                </div>`
            ).join('');
        }
    } catch (error) {
        console.error("Error updating activity feed:", error);
    }

    // --- FIX: Update Officer Status List ---
    try {
        const officerStatusEl = document.getElementById('officer-status-list');
        if (officerStatusEl) {
            officerStatusEl.innerHTML = Object.values(database.officers).map(off => {
                const user = Object.values(database.users).find(u => u.id === off.id);
                return `<div class="p-2 rounded card flex justify-between items-center">
                    <div>
                        <span class="font-bold text-primary">${user ? user.name : off.id}</span>
                        <span class="ml-2 text-xs text-tertiary">(${off.id})</span>
                        <span class="ml-2 px-2 py-1 rounded ${off.onDuty ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'} font-semibold text-xs">${off.onDuty ? 'On Duty' : 'Off Duty'}</span>
                        ${off.sosActive ? '<span class="ml-2 px-2 py-1 rounded bg-red-100 text-red-700 font-bold text-xs">SOS</span>' : ''}
                    </div>
                    <div>
                        ${off.assignedIncidentId ? `<span class="text-blue-600 font-bold text-xs">Assigned: #${off.assignedIncidentId}</span>` : '<span class="text-tertiary text-xs">Standby</span>'}
                    </div>
                </div>`;
            }).join('');
        }
    } catch (error) {
        console.error("Error updating officer status list:", error);
    }
}

function initOfficerView() {
    const officerSelect = document.getElementById('officer-select');
    officerSelect.innerHTML = Object.values(database.users).filter(u => u.role === 'officer').map(u => `<option value="${u.id}">${u.name} (${u.id})</option>`).join('');
    
    if (currentUser.role === 'admin') {
        document.getElementById('officer-selector-container').style.display = 'flex';
        officerSelect.value = currentOfficerId;
    } else if (currentUser.role === 'officer') {
        document.getElementById('officer-selector-container').style.display = 'none';
        currentOfficerId = currentUser.id;
    }
   
    officerSelect.addEventListener('change', (e) => {
    currentOfficerId = e.target.value;
    refreshOfficerView();
    // Update duty toggle for selected officer
    const dutyToggle = document.getElementById('duty-toggle');
    dutyToggle.checked = database.officers[currentOfficerId].onDuty;
});

    const dutyToggle = document.getElementById('duty-toggle');
    dutyToggle.addEventListener('change', (e) => {
        database.officers[currentOfficerId].onDuty = e.target.checked;
        const status = e.target.checked ? 'ON DUTY' : 'OFF DUTY';
        logActivity(`Officer ${currentOfficerId} is now ${status}.`);
        refreshOfficerView();
    });
    
    document.getElementById('sos-btn').addEventListener('click', () => {
        const officer = database.officers[currentOfficerId];
        officer.sosActive = !officer.sosActive; // Toggle SOS
        const status = officer.sosActive ? 'ACTIVATED' : 'DEACTIVATED';
        logActivity(`Officer ${officer.id} ${status} SOS!`, 'High');
        showNotification('SOS ALERT!', `Officer ${officer.id} has activated their SOS beacon!`);
    });

    refreshOfficerView();
}

function refreshOfficerView() {
    const standbyView = document.getElementById('officer-standby-view');
    const incidentView = document.getElementById('officer-incident-view');
    const detailsEl = document.getElementById('officer-incident-details');
    const dutyToggle = document.getElementById('duty-toggle');
    const dutyStatusLabel = document.getElementById('duty-status-label');

    const officer = database.officers[currentOfficerId];
    if (!officer) return;

    // Always update toggle to match selected officer
    dutyToggle.checked = officer.onDuty;
    dutyStatusLabel.textContent = officer.onDuty ? "ON DUTY" : "OFF DUTY";
    dutyStatusLabel.className = `text-lg font-bold ${officer.onDuty ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}`;

    const incident = database.incidents.find(i => i.id === officer.assignedIncidentId);

    if (incident) {
        standbyView.style.display = 'none';
        incidentView.style.display = 'grid';

        const priorityColors = { 'High': 'bg-red-500 text-white', 'Medium': 'bg-yellow-400 text-black', 'Low': 'bg-blue-500 text-white' };
        detailsEl.innerHTML = `
            <div class="card p-4 rounded-lg">
                <div class="flex justify-between items-start">
                    <div>
                        <h3 class="font-bold text-xl" style="color: var(--primary-color);">Active Incident #${incident.id}</h3>
                        <p id="case-timer" class="text-sm font-mono text-tertiary">Active for: 00:00:00</p>
                    </div>
                    <span class="px-3 py-1 text-sm font-bold rounded-full ${priorityColors[incident.priority]}">${incident.priority}</span>
                </div>
                <div class="space-y-2 text-sm mt-4">
                    <p><strong>Type:</strong> ${incident.type}</p>
                    <p><strong>Reported At:</strong> ${new Date(incident.timestamp).toLocaleTimeString()}</p>
                    <p><strong>Description:</strong> ${incident.description}</p>
                    <p><strong>Reporter Contact:</strong> ${incident.anonymous ? '<i>Anonymous</i>' : `<a href="tel:${incident.phone}" class="text-blue-500 underline">${incident.phone}</a>`}</p>
                </div>
            </div>
            <div class="card p-4 rounded-lg">
                <h4 class="font-semibold text-secondary mb-1">Case Log</h4>
                <div id="incident-log" class="text-xs font-mono bg-gray-800 text-green-400 p-2 rounded h-24 overflow-y-auto">${incident.log.join('<br>')}</div>
            </div>
             <div class="card p-4 rounded-lg">
                <div class="flex space-x-2 mb-2">
                    <input id="log-update-input" type="text" class="block w-full text-sm p-2 rounded-md" placeholder="Add a log entry...">
                    <button id="add-log-btn" class="bg-blue-500 text-white px-4 rounded-md hover:bg-blue-600 text-sm">Log</button>
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <button id="backup-btn" class="w-full bg-yellow-500 text-white font-bold py-2 px-3 rounded-lg hover:bg-yellow-600 text-sm ${incident.backupRequested ? 'opacity-50 cursor-not-allowed' : ''}" ${incident.backupRequested ? 'disabled' : ''}>Request Backup</button>
                    <button id="resolve-btn" class="w-full bg-green-500 text-white font-bold py-2 px-3 rounded-lg hover:bg-green-600 text-sm">Mark as Resolved</button>
                </div>
            </div>
            <!-- Show this when incident.status === 'resolved' and feedback not yet submitted -->
            <div id="incident-feedback-form" class="mb-4">
                <label for="incident-feedback" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Please confirm resolution or provide feedback
                </label>
                <textarea id="incident-feedback" rows="3" class="block w-full text-sm p-2 rounded-md shadow-sm bg-gray-50 dark:bg-gray-700"></textarea>
                <button id="submit-feedback-btn" class="mt-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
                    Submit Feedback
                </button>
            </div>
        `;
        
        const timerEl = document.getElementById('case-timer');
        if (incident.assignmentTime) {
            const secondsActive = Math.floor((new Date() - incident.assignmentTime) / 1000);
            timerEl.textContent = `Active for: ${formatTime(secondsActive)}`;
        }
        
        document.getElementById('add-log-btn').addEventListener('click', () => {
            const input = document.getElementById('log-update-input');
            if (input.value.trim()) {
                incident.log.push(`${new Date().toLocaleTimeString()}: ${input.value.trim()}`);
                input.value = '';
                saveDatabaseToStorage();
                refreshOfficerView();
            }
        });
        
        document.getElementById('backup-btn').addEventListener('click', () => {
            incident.backupRequested = true;
            incident.log.push(`${new Date().toLocaleTimeString()}: BACKUP REQUESTED`);
            logActivity(`Officer ${officer.id} requested backup for Incident #${incident.id}.`, 'Medium');
            saveDatabaseToStorage();
            refreshOfficerView();
        });

        document.getElementById('resolve-btn').addEventListener('click', (e) => {
            incident.status = 'resolved';
            officer.assignedIncidentId = null;
            incident.log.push(`${new Date().toLocaleTimeString()}: Case Resolved by ${officer.id}`);
            logActivity(`Incident #${incident.id} resolved by ${officer.id}.`);
            saveDatabaseToStorage();
            refreshOfficerView();
        });

        document.getElementById('submit-feedback-btn').addEventListener('click', () => {
            const feedbackInput = document.getElementById('incident-feedback');
            const feedback = feedbackInput.value.trim();
            if (feedback) {
                incident.log.push(`${new Date().toLocaleTimeString()}: Feedback - ${feedback}`);
                incident.status = 'resolved';
                officer.assignedIncidentId = null;
                logActivity(`Incident #${incident.id} feedback submitted: ${feedback}`);
                saveDatabaseToStorage();
                refreshOfficerView();
            }
        });

        if (!officerMap) {
            officerMap = L.map('officer-map').setView(BASIRHAT_COORDS, 14);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(officerMap);
        }

        if (!mapMarkers.officer) mapMarkers.officer = {};
        
        const officerLatLng = L.latLng(officer.lat, officer.lng);
        const incidentLatLng = L.latLng(incident.lat, incident.lng);

        if (!mapMarkers.officer.officer) { mapMarkers.officer.officer = L.marker(officerLatLng, { icon: officerIcon }).addTo(officerMap).bindPopup("Your Location");
        } else { mapMarkers.officer.officer.setLatLng(officerLatLng); }

        if (!mapMarkers.officer.incident) { mapMarkers.officer.incident = L.marker(incidentLatLng, { icon: incidentIcon }).addTo(officerMap).bindPopup("Incident Location");
        } else { mapMarkers.officer.incident.setLatLng(incidentLatLng); }

        if (!mapMarkers.officer.route) { 
            mapMarkers.officer.route = L.polyline([officerLatLng, incidentLatLng], { color: '#2563eb', dashArray: '5, 10' }).addTo(officerMap);
        } else { 
            mapMarkers.officer.route.setLatLngs([officerLatLng, incidentLatLng]); }
        officerMap.fitBounds(L.featureGroup([mapMarkers.officer.officer, mapMarkers.officer.incident]).getBounds().pad(0.5));

    } else {
        standbyView.style.display = 'block';
        incidentView.style.display = 'none';
         if (officerMap) {
            officerMap.remove();
            officerMap = null;
            mapMarkers.officer = {};
        }
    }
}

function simulateOfficerMovement(officerId) {
    const officer = database.officers[officerId];
    if (!officer || !officer.onDuty || officer.sosActive) return; 

    if (officer.assignedIncidentId) {
        const incident = database.incidents.find(i => i.id === officer.assignedIncidentId);
        if (incident && incident.status === 'assigned') {
            officer.lat += (incident.lat - officer.lat) * 0.1;
            officer.lng += (incident.lng - officer.lng) * 0.1;
        }
    } else {
        officer.lat += (Math.random() - 0.5) * 0.001;
        officer.lng += (Math.random() - 0.5) * 0.001;
    }
}

// Clear all Smart Police Tracker data from localStorage
function clearAllSPTData() {
    localStorage.removeItem('spt_users');
    localStorage.removeItem('spt_incidents');
    localStorage.removeItem('spt_incidentCounter');
    localStorage.removeItem('spt_activityLog');
    localStorage.removeItem('spt_officers');
    localStorage.removeItem('spt_officerCounter');
    localStorage.removeItem('spt_theme');
}
const resetBtn = document.getElementById('reset-data-btn');
const resetStatus = document.getElementById('reset-data-status');
if (resetBtn) {
    resetBtn.onclick = () => {
        if (confirm("Are you sure you want to reset ALL data? This cannot be undone.")) {
            clearAllSPTData();
            resetStatus.textContent = "✅ All data has been reset. Reloading...";
            setTimeout(() => window.location.reload(), 1200);
        }
    };
}

document.addEventListener('DOMContentLoaded', () => {
    loadDatabaseFromStorage();
    
    const savedTheme = localStorage.getItem('spt_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(savedTheme);

    showSignupLink.addEventListener('click', (e) => {
        e.preventDefault();
        loginView.style.display = 'none';
        signupView.style.display = 'block';
    });
    showLoginLink.addEventListener('click', (e) => {
        e.preventDefault();
        signupView.style.display = 'none';
        loginView.style.display = 'block';
    });
    signupBtn.addEventListener('click', handleSignup);

    Object.entries(buttons).forEach(([name, btn]) => {
        btn.addEventListener('click', () => switchView(name));
    });
});

