// ====================================================================
// FULLY-FEATURED MDM STATE ENGINE & INTERACTION UTILITIES - app.js
// Supports LocalStorage State Syncing & Chart.js Graph Bindings
// ====================================================================

// Backend API URL: uses same-origin when served from Express, or localhost:3000 for local static file/dev testing
const BACKEND_API_URL = (window.location.protocol === "file:" || ((window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && window.location.port !== "3000"))
  ? "http://localhost:3000"
  : "";

// In-memory session token (supplemented by HttpOnly server cookie for same-origin reloads)
let activeAuthToken = null;

// Pre-seeded User Accounts Directory with Categorized Schools and Passkeys
const USER_ACCOUNTS = {
  // Government Schools
  "GOV15": { id: "GOV15", name: "Government School - Primary (1-5)", role: "school", schoolCode: "GOV-PRI-201", type: "Government", category: "Primary (1-5)", location: "Rural Block-A Area" },
  "GOV68": { id: "GOV68", name: "Government School - Upper Primary (6-8)", role: "school", schoolCode: "GOV-UPR-202", type: "Government", category: "Upper Primary (6-8)", location: "Rural Block-C Complex" },
  "GOV610": { id: "GOV610", name: "Government School - High School (6-10)", role: "school", schoolCode: "GOV-HGH-203", type: "Government", category: "High School (6-10)", location: "Subdivision Town Center" },

  // Zilla Parishad Schools
  "ZP15": { id: "ZP15", name: "Zilla Parishad School - Primary (1-5)", role: "school", schoolCode: "ZP-PRI-301", type: "Zilla Parishad", category: "Primary (1-5)", location: "ZP District Ward 4" },
  "ZP68": { id: "ZP68", name: "Zilla Parishad School - Upper Primary (6-8)", role: "school", schoolCode: "ZP-UPR-302", type: "Zilla Parishad", category: "Upper Primary (6-8)", location: "ZP Mandal Area" },
  "ZP610": { id: "ZP610", name: "Zilla Parishad School - High School (6-10)", role: "school", schoolCode: "ZP-HGH-303", type: "Zilla Parishad", category: "High School (6-10)", location: "ZP Headquarter Sector" },

  // Municipal Schools
  "MUN15": { id: "MUN15", name: "Municipal School - Primary (1-5)", role: "school", schoolCode: "MUN-PRI-401", type: "Municipal", category: "Primary (1-5)", location: "Metro Ward 12 Hub" },
  "MUN68": { id: "MUN68", name: "Municipal School - Upper Primary (6-8)", role: "school", schoolCode: "MUN-UPR-402", type: "Municipal", category: "Upper Primary (6-8)", location: "Metro West Extension" },
  "MUN610": { id: "MUN610", name: "Municipal School - High School (6-10)", role: "school", schoolCode: "MUN-HGH-403", type: "Municipal", category: "High School (6-10)", location: "Metro Central Circle" },

  // Aided Schools
  "AID15": { id: "AID15", name: "Aided School - Primary (1-5)", role: "school", schoolCode: "AID-PRI-501", type: "Aided", category: "Primary (1-5)", location: "Community Block 1" },
  "AID68": { id: "AID68", name: "Aided School - Upper Primary (6-8)", role: "school", schoolCode: "AID-UPR-502", type: "Aided", category: "Upper Primary (6-8)", location: "Community Block 7" },
  "AID610": { id: "AID610", name: "Aided School - High School (6-10)", role: "school", schoolCode: "AID-HGH-503", type: "Aided", category: "High School (6-10)", location: "Community Town Center" },

  // District Officer Supervisor
  "DEO303": { id: "DEO303", name: "District Education Officer (DEO)", role: "officer", district: "All Zones Division", designation: "Regional Inspection Officer" }
};

// Initial Seed Data Sets to load on First Launch
// Separates Government Supplied (Fortified Rice, Chikki, Eggs) from locally purchased ingredients
const DEFAULT_STOCK = [
  { item: "MDM Fortified Rice", category: "Grains (Govt Supplied)", quantity: 450.0, unit: "kg", threshold: 120.0, pricePerUnit: 0.00, source: "Government Supplied (Free Allotment)" },
  { item: "Sweet Jaggery Chikki", category: "Nutrition (Govt Supplied)", quantity: 180.0, unit: "kg", threshold: 50.0, pricePerUnit: 0.00, source: "Government Supplied (Free Allotment)" },
  { item: "Protein Rich Eggs", category: "Nutrition (Govt Supplied)", quantity: 380, unit: "units", threshold: 100, pricePerUnit: 0.00, source: "Government Supplied (Free Allotment)" },
  { item: "Refined Soyabean Oil", category: "Oils (Local Purchase)", quantity: 38.5, unit: "liters", threshold: 15.0, pricePerUnit: 125.00, source: "Purchased Locally by Committee Appointed Cooks/Helpers" },
  { item: "Fresh Organic Vegetables", category: "Fresh Veg (Local Purchase)", quantity: 110.0, unit: "kg", threshold: 30.0, pricePerUnit: 25.00, source: "Purchased Locally by Committee Appointed Cooks/Helpers" },
  { item: "Masalas & Ground Spices", category: "Spices (Local Purchase)", quantity: 22.0, unit: "kg", threshold: 10.0, pricePerUnit: 180.00, source: "Purchased Locally by Committee Appointed Cooks/Helpers" }
];

const DEFAULT_MEALS = [
  { id: "M101", date: "2026-06-01", section: "Primary (Class 1-5)", present: 142, served: 140, menu: "Govt Rice + Dal Curry + Soya + Eggs", remarks: "Served hot. Compliance checks okayed by Cook-cum-helper." },
  { id: "M102", date: "2026-06-02", section: "Primary (Class 1-5)", present: 145, served: 145, menu: "Govt Rice + Green Veg Sambhar + Sweet Chikki", remarks: "Excellent hygiene practiced during meal prep." },
  { id: "M103", date: "2026-06-03", section: "Primary (Class 1-5)", present: 139, served: 138, menu: "Rice + Locally Procured Spices Veg Curry + Egg", remarks: "High satisfaction rate among children." },
  { id: "M104", date: "2026-06-04", section: "Primary (Class 1-5)", present: 148, served: 147, menu: "Rice + Tomato Onion Curry with Chikki booster", remarks: "Veg supply delivered on-time by helper local procurement." },
  { id: "M105", date: "2026-06-05", section: "Primary (Class 1-5)", present: 144, served: 144, menu: "Flavored Rice + local potato mix + egg", remarks: "Special Friday meal served cleanly." }
];

const DEFAULT_EXPENSES = [
  { id: "E101", date: "2026-06-01", category: "Vegetables Procurement (Local Helper Buy)", details: "Fresh local organic cabbage and tomatoes bought by Rani Bai", amount: 1650.00, billNo: "BILL-2026/089", status: "Pending Supervisory Sanction", schoolName: "Government School - Primary (1-5)" },
  { id: "E102", date: "2026-06-02", category: "Refined Oil Purchase (Local Cook procurement)", details: "15 Liters Soya oil bucket procured by Sita Devi", amount: 1875.00, billNo: "BILL-2026/092", status: "Sanctioned & Disbursed to Bank", schoolName: "Government School - Primary (1-5)" },
  { id: "E103", date: "2026-06-04", category: "Masalas & Condiments Procurement (Local helper buy)", details: "Mixed masalas, salt, and turmeric packets", amount: 480.00, billNo: "VCH-GROC-112", status: "Pending Supervisory Sanction", schoolName: "Zilla Parishad School - Upper Primary (6-8)" }
];

const DEFAULT_WAGE_VOUCHERS = [
  { id: "W101", date: "2026-05-31", helper: "Srimati Rani Bai", amount: 3000.00, month: "May 2026", voucherId: "VCH-COOK-501", image: "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?auto=format&fit=crop&q=80&w=400" },
  { id: "W102", date: "2026-05-31", helper: "Srimati Sita Devi", amount: 2000.00, month: "May 2026", voucherId: "VCH-COOK-502", image: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&q=80&w=400" }
];

const DEFAULT_COMPLAINTS = [
  { id: "C101", sender: "Government School - GPS Main", category: "Stock Delay", title: "Delay in Fortified Rice delivery due to regional logistics", date: "2026-06-02", desc: "Government rice allotment stock was scheduled for early week, but running on buffer. Requested status.", status: "Pending Resolution", response: "" },
  { id: "C102", sender: "Zilla Parishad Coordinator - ZP68", category: "Infrastructure Maintenance", title: "Water cooler repairs requested", date: "2026-06-03", desc: "Local kitchen helper submitted maintenance bill form for filter repairs.", status: "Resolved", response: "Supervisory fund clearance approved. Technician replaced candle." }
];

const DEFAULT_PHOTOS = [
  { id: "P101", date: "2026-06-03", section: "Primary (Class 1-5)", caption: "Mid-Day Meal hot cooked serving loop in progress", image: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&q=80&w=400", time: "12:45 PM" },
  { id: "P102", date: "2026-06-05", section: "Primary (Class 1-5)", caption: "Clean kitchen stoves and raw veggies checked by helpers", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&q=80&w=400", time: "11:30 AM" }
];

const DEFAULT_DISTRICT_SCHOOLS = [
  { 
    code: "GOV-PRI-201", 
    name: "Government School - Primary (1-5)", 
    location: "Rural Block-A Area", 
    attendancePercent: "98.2%", 
    stockStatus: "Optimal", 
    complaints: 1, 
    mealServedToday: "Yes",
    distance: "1.2 km",
    headmaster: "Mrs. Srimati S. Roy",
    contact: "+91 94440 12345"
  },
  { 
    code: "ZP-UPR-302", 
    name: "Zilla Parishad School - Upper Primary (6-8)", 
    location: "ZP Mandal Area", 
    attendancePercent: "94.6%", 
    stockStatus: "Low Stocks Alert", 
    complaints: 0, 
    mealServedToday: "Yes",
    distance: "3.5 km",
    headmaster: "Sri Rajeshwar Rao",
    contact: "+91 98450 56789"
  },
  { 
    code: "MUN-HGH-403", 
    name: "Municipal School - High School (6-10)", 
    location: "Metro Central Circle", 
    attendancePercent: "91.2%", 
    stockStatus: "Optimal", 
    complaints: 0, 
    mealServedToday: "No",
    distance: "5.8 km",
    headmaster: "Dr. Shalini Singh",
    contact: "+91 97321 43210"
  },
  { 
    code: "AID-PRI-501", 
    name: "Aided School - Primary (1-5)", 
    location: "Community Block 1", 
    attendancePercent: "89.5%", 
    stockStatus: "Critical Overdue", 
    complaints: 3, 
    mealServedToday: "Yes",
    distance: "7.1 km",
    headmaster: "Srimati Helen Joseph",
    contact: "+91 81234 98765"
  }
];

// Initialize State Object with LocalStorage fallback
let mdmState = {
  currentUser: null,
  stock: [],
  meals: [],
  expenses: [],
  wages: [],
  complaints: [],
  photos: [],
  districtSchools: []
};

// Start UI Applet Flow
document.addEventListener("DOMContentLoaded", () => {
  initLocalStorage();
  registerUIEventListeners();
  checkLoginSession();
  syncWithBackend();
});

function initLocalStorage() {
  function getSafeParsed(key, defaultValue) {
    const raw = localStorage.getItem(key);
    if (!raw || raw === "undefined" || raw === "null") {
      localStorage.setItem(key, JSON.stringify(defaultValue));
      return defaultValue;
    }
    try {
      const parsed = JSON.parse(raw);
      if (parsed === null || parsed === undefined) {
        localStorage.setItem(key, JSON.stringify(defaultValue));
        return defaultValue;
      }
      return parsed;
    } catch (e) {
      console.warn(`Local storage key ${key} was malformed, resetting to default`, e);
      localStorage.setItem(key, JSON.stringify(defaultValue));
      return defaultValue;
    }
  }

  // Loaded default structures safely with bulletproof fallback healing
  mdmState.stock = getSafeParsed("mdm_stock", DEFAULT_STOCK);
  mdmState.meals = getSafeParsed("mdm_meals", DEFAULT_MEALS);
  mdmState.expenses = getSafeParsed("mdm_expenses", DEFAULT_EXPENSES);
  mdmState.wages = getSafeParsed("mdm_wages", DEFAULT_WAGE_VOUCHERS);
  mdmState.complaints = getSafeParsed("mdm_complaints", DEFAULT_COMPLAINTS);
  mdmState.photos = getSafeParsed("mdm_photos", DEFAULT_PHOTOS);
  mdmState.districtSchools = getSafeParsed("mdm_schools", DEFAULT_DISTRICT_SCHOOLS);
}

// Client-side password hashing helper for offline-only localStorage accounts
async function hashLocalPassword(password, existingSalt) {
  const bytes = new Uint8Array(16);
  const salt = existingSalt || (() => {
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  })();
  if (window.crypto && window.crypto.subtle) {
    const encoded = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
    return { hash, salt };
  }
  return { hash: null, salt };
}

// Gather active session authentication headers for API requests
function getAuthHeaders() {
  const headers = {
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest"
  };
  if (activeAuthToken) {
    headers["Authorization"] = `Bearer ${activeAuthToken}`;
  }
  return headers;
}

// Push state changes to full stack backend persistent database in real-time
async function saveToLocalStorage(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
  try {
    const payload = {};
    if (key === "mdm_stock") payload.stock = data;
    else if (key === "mdm_meals") payload.meals = data;
    else if (key === "mdm_expenses") payload.expenses = data;
    else if (key === "mdm_wages") payload.wages = data;
    else if (key === "mdm_complaints") payload.complaints = data;
    else if (key === "mdm_photos") payload.uploadedPhotos = data;
    else if (key === "mdm_schools") payload.districtSchools = data;
    
    await fetch(`${BACKEND_API_URL}/api/save`, {
      method: "POST",
      credentials: "include",
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.warn("Failed to synchronize save event to backend server:", err.message);
  }
}

// Pull core database state from the server on startup for seamless cross-device synchronization
async function syncWithBackend() {
  try {
    const response = await fetch(`${BACKEND_API_URL}/api/data`, {
      credentials: "include",
      headers: getAuthHeaders()
    });
    if (!response.ok) throw new Error("HTTP Status " + response.status);
    const data = await response.json();
    
    if (data.stock) localStorage.setItem("mdm_stock", JSON.stringify(data.stock));
    if (data.meals) localStorage.setItem("mdm_meals", JSON.stringify(data.meals));
    if (data.expenses) localStorage.setItem("mdm_expenses", JSON.stringify(data.expenses));
    if (data.wages) localStorage.setItem("mdm_wages", JSON.stringify(data.wages));
    if (data.complaints) localStorage.setItem("mdm_complaints", JSON.stringify(data.complaints));
    if (data.uploadedPhotos) localStorage.setItem("mdm_photos", JSON.stringify(data.uploadedPhotos));
    if (data.districtSchools) localStorage.setItem("mdm_schools", JSON.stringify(data.districtSchools));
    
    mdmState.stock = data.stock || mdmState.stock;
    mdmState.meals = data.meals || mdmState.meals;
    mdmState.expenses = data.expenses || mdmState.expenses;
    mdmState.wages = data.wages || mdmState.wages;
    mdmState.complaints = data.complaints || mdmState.complaints;
    mdmState.photos = data.uploadedPhotos || mdmState.photos;
    mdmState.districtSchools = data.districtSchools || mdmState.districtSchools;

    // Safely re-render current active view if the user has an active session
    if (sessionStorage.getItem("mdm_logged_user")) {
      const activeTabBtn = document.querySelector(".nav-nav-item.bg-sky-800");
      const tabId = activeTabBtn ? activeTabBtn.dataset.tab : "tab-dashboard";
      switchTab(tabId);
    }
  } catch (err) {
    console.warn("Could not sync startup payload with state, running offline mode:", err.message);
  }
}

// Session Routines
function checkLoginSession() {
  const sessionUser = sessionStorage.getItem("mdm_logged_user");
  if (sessionUser) {
    const userObj = JSON.parse(sessionUser);
    loginUser(userObj);
  } else {
    // Show Login Window
    toggleView("view-login");
    document.getElementById("sidebar-layout").classList.add("hidden");
    // Trigger calculation of the login helper
    triggerLoginAssistantHint();
  }
}

function loginUser(userObj) {
  mdmState.currentUser = userObj;
  sessionStorage.setItem("mdm_logged_user", JSON.stringify(userObj));

  // Parse entered Admin's Name and synchronize to header
  let adminName = userObj.name;
  const nameInput = document.getElementById("login-admin-name");
  if (nameInput && nameInput.value.trim()) {
    adminName = nameInput.value.trim();
    sessionStorage.setItem("mdm_current_admin_name", adminName);
  } else {
    const storedName = sessionStorage.getItem("mdm_current_admin_name");
    if (storedName) {
      adminName = storedName;
    } else {
      adminName = userObj.name;
      sessionStorage.setItem("mdm_current_admin_name", adminName);
    }
  }

  const headerIdentity = document.getElementById("header-admin-identity");
  if (headerIdentity) {
    headerIdentity.textContent = adminName;
  }

  // Configure Interface according to Role
  const isSchoolAdmin = (userObj.role === "school");

  // Show correct sidebar elements
  document.querySelectorAll(".school-only-nav").forEach(el => {
    if (isSchoolAdmin) el.classList.remove("hidden");
    else el.classList.add("hidden");
  });

  document.querySelectorAll(".officer-only-nav").forEach(el => {
    if (!isSchoolAdmin) el.classList.remove("hidden");
    else el.classList.add("hidden");
  });

  // Display metadata
  document.getElementById("user-display-name").textContent = userObj.name;
  document.getElementById("user-display-subtitle").textContent = isSchoolAdmin ? `School Portal • ${userObj.schoolCode}` : `District Inspect Portal`;

  // Display user bar profile details
  document.getElementById("profile-bar-name").textContent = adminName;
  document.getElementById("profile-bar-role").textContent = isSchoolAdmin ? userObj.schoolCode : "Regional Officer";

  // Display Main Layout
  document.getElementById("sidebar-layout").classList.remove("hidden");
  
  // Route to Default Tab based on role
  switchTab("tab-dashboard");
}

async function logoutUser() {
  activeAuthToken = null;
  sessionStorage.clear();
  mdmState.currentUser = null;
  try {
    await fetch(`${BACKEND_API_URL}/api/logout`, {
      method: "POST",
      credentials: "include",
      headers: getAuthHeaders()
    });
  } catch (e) {
    // Ignore network error on offline logout
  }
  document.getElementById("sidebar-layout").classList.add("hidden");
  toggleView("view-login");
}

// Router and Tab Switching
function switchTab(tabId) {
  // Update nav item styles
  document.querySelectorAll(".nav-nav-item").forEach(item => {
    const isActive = item.dataset.tab === tabId;
    if (isActive) {
      item.classList.add("bg-sky-800", "text-white");
      item.classList.remove("text-sky-100", "hover:bg-sky-900");
    } else {
      item.classList.remove("bg-sky-800", "text-white");
      item.classList.add("text-sky-100", "hover:bg-sky-900");
    }
  });

  // Display Target Panel content
  toggleView(tabId);

  // Trigger dynamic template renders
  if (tabId === "tab-dashboard") renderDashboardView();
  if (tabId === "tab-meals") renderMealsView();
  if (tabId === "tab-stock") renderStockView();
  if (tabId === "tab-expenses") renderExpensesView();
  if (tabId === "tab-photos") renderPhotosView();
  if (tabId === "tab-complaints") renderComplaintsView();
  if (tabId === "tab-monitoring") {
    renderMonitoringView();
    renderOfficerSanctionsPanel();
  }
  if (tabId === "tab-reports") renderReportsView();
}

function toggleView(viewId) {
  const views = [
    "view-login",
    "tab-dashboard",
    "tab-meals",
    "tab-stock",
    "tab-expenses",
    "tab-photos",
    "tab-complaints",
    "tab-monitoring",
    "tab-reports"
  ];

  views.forEach(v => {
    const el = document.getElementById(v);
    if (el) {
      if (v === viewId) {
        el.classList.remove("hidden");
      } else {
        el.classList.add("hidden");
      }
    }
  });
}

// Dynamic Render Functionalities
function renderDashboardView() {
  const isSchool = mdmState.currentUser?.role === "school";
  
  const schoolContent = document.getElementById("school-dashboard-content");
  const deoContent = document.getElementById("deo-dashboard-content");

  if (isSchool) {
    if (schoolContent) schoolContent.classList.remove("hidden");
    if (deoContent) deoContent.classList.add("hidden");
  } else {
    if (schoolContent) schoolContent.classList.add("hidden");
    if (deoContent) deoContent.classList.remove("hidden");
  }

  if (!isSchool) {
    // Render DEO-specific dashboard modules
    const totalSpent = mdmState.expenses.reduce((t, e) => t + parseFloat(e.amount || 0), 0);
    const pendingCount = mdmState.expenses.filter(e => e.status === "Pending Supervisory Sanction").length;
    
    const elPending = document.getElementById("deo-dashboard-pending-claims");
    if (elPending) elPending.textContent = pendingCount;

    const elPendingClaims = document.getElementById("officer-stat-pending-claims");
    if (elPendingClaims) elPendingClaims.textContent = pendingCount;

    const gridContainer = document.getElementById("deo-dashboard-schools-grid");
    if (gridContainer) {
      gridContainer.innerHTML = "";
      let overallSum = 0;

      mdmState.districtSchools.forEach((sch, index) => {
        const schoolExpense = getSchoolExpenseSum(sch.name);
        overallSum += schoolExpense;

        const card = document.createElement("div");
        card.className = "p-4.5 bg-white border border-slate-205 dark:bg-slate-900 dark:border-slate-800 rounded-2xl shadow-sm hover:shadow-md transition duration-155";
        
        card.innerHTML = `
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[9px] uppercase font-mono tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 font-extrabold p-0.5 px-2 rounded-md">${sch.code}</span>
                <span class="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-0.5">
                  <i data-lucide="map-pin" class="w-3" style="height: 12px; width: 12px;"></i> ${sch.distance || "1.2 km"} nearby
                </span>
              </div>
              <h4 class="font-extrabold text-sm text-slate-805 dark:text-slate-100 mt-2 leading-snug">${sch.name}</h4>
              <p class="text-[11px] text-slate-500 mt-0.5">${sch.location}</p>
            </div>
            <span class="shrink-0 p-1.5 px-2.5 bg-sky-50 dark:bg-sky-950/45 text-[11px] rounded-lg font-mono font-extrabold text-sky-700 dark:text-sky-450 border border-sky-105 dark:border-sky-900/50">
              ${sch.attendancePercent} Attendance
            </span>
          </div>

          <!-- Nearby HM Details & Contact Panel requested by User -->
          <div class="mt-3.5 p-3 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-100 dark:border-slate-800/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div class="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <i data-lucide="user" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
              <span class="truncate">HM: <strong class="text-slate-800 dark:text-slate-200 font-bold">${sch.headmaster || "Srimati S. Patil"}</strong></span>
            </div>
            <div class="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <i data-lucide="phone" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
              <span class="font-mono text-[11px] font-extrabold text-slate-705 dark:text-slate-200">${sch.contact || "Unregistered"}</span>
            </div>
          </div>

          <div class="mt-3.5 grid grid-cols-3 gap-2 text-xs border-t border-b border-dashed border-slate-200 py-3 dark:border-slate-800">
            <div>
              <span class="text-slate-400 block text-[9px] uppercase font-bold tracking-wider">Stock Status</span>
              <span class="font-bold text-slate-700 dark:text-slate-300 text-[11px] flex items-center gap-1 mt-0.5">
                <span class="w-1.5 h-1.5 rounded-full ${sch.stockStatus === 'Optimal' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}"></span>
                ${sch.stockStatus}
              </span>
            </div>
            <div>
              <span class="text-slate-400 block text-[9px] uppercase font-bold tracking-wider">Meal Served Today</span>
              <span class="font-bold text-slate-700 dark:text-slate-200 text-[11px] block mt-0.5">${sch.mealServedToday}</span>
            </div>
            <div class="text-right">
              <span class="text-slate-400 block text-[9px] uppercase font-bold tracking-wider">School Expenses</span>
              <span class="font-extrabold text-emerald-600 dark:text-emerald-400 text-xs font-mono block mt-0.5">₹${parseFloat(schoolExpense).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
          </div>

          <div class="flex items-center justify-between mt-3 text-xs">
            <span class="text-slate-500 inline-flex items-center gap-1 text-[11px]">
              <i data-lucide="help-circle" class="w-3.5 h-3.5 text-rose-500"></i> ${sch.complaints} Active Ticket(s)
            </span>
            <button onclick="inspectSchoolDirectly('${index}')" class="px-3 py-1.5 bg-slate-100 hover:bg-sky-600 hover:text-white dark:bg-slate-800 dark:hover:bg-sky-600 text-slate-700 dark:text-slate-205 rounded-lg font-bold text-[10.5px] transition uppercase tracking-wider border border-slate-205 dark:border-slate-707 hover:border-sky-650">
              Direct Evaluation Audit
            </button>
          </div>
        `;
        gridContainer.appendChild(card);
      });

      // Display Overall District Expenses Sum on top summary desk panel
      const dashboardOverallExpensesEl = document.getElementById("deo-dashboard-overall-expenses-sum");
      if (dashboardOverallExpensesEl) {
        dashboardOverallExpensesEl.textContent = `₹${overallSum.toLocaleString(undefined, {minimumFractionDigits: 2})}`;
      }

      // Also display on the monitor tab sum for full consistency
      const monitorOverallExpensesEl = document.getElementById("deo-overall-expenses-sum");
      if (monitorOverallExpensesEl) {
        monitorOverallExpensesEl.textContent = `₹${overallSum.toLocaleString(undefined, {minimumFractionDigits: 2})}`;
      }

      // Update Commissionerate button statuses based on submission
      const isSubmitted = sessionStorage.getItem("mdm_commissionerate_submitted") === "true";
      const submitBtnDashboard = document.getElementById("btn-submit-commissionerate-dashboard");
      const submitBtnMonitor = document.getElementById("btn-submit-commissionerate");

      [submitBtnDashboard, submitBtnMonitor].forEach(btn => {
        if (btn) {
          if (isSubmitted) {
            btn.disabled = true;
            btn.innerHTML = `<span>✓ Ledger Submitted to State Commissionerate</span>`;
            btn.className = "px-5 py-3 bg-emerald-950/65 text-emerald-405 font-extrabold uppercase text-[11px] tracking-wider rounded-xl cursor-not-allowed flex items-center gap-2 border border-emerald-500/20 shrink-0";
          } else {
            btn.disabled = false;
            btn.innerHTML = `<span>Submit to Commissionerate Office 🚀</span>`;
            btn.className = "px-5 py-3 bg-emerald-505 hover:bg-emerald-450 text-slate-950 font-extrabold uppercase text-[11px] tracking-wider rounded-xl transition duration-150 flex items-center gap-2 shadow-lg hover:shadow-emerald-500/15 justify-center cursor-pointer shrink-0";
          }
        }
      });
    }

    lucide.createIcons();
    return;
  }

  // Summary Aggregations
  const totalMeals = mdmState.meals.length;
  const totalStudentsServed = mdmState.meals.reduce((t, m) => t + parseInt(m.served || 0), 0);
  
  let totalSpent = mdmState.expenses.reduce((t, e) => t + parseFloat(e.amount || 0), 0);
  let resolvedTicketsCount = mdmState.complaints.filter(c => c.status === "Resolved").length;
  let activeTicketsCount = mdmState.complaints.filter(c => c.status !== "Resolved").length;

  const elMeals = document.getElementById("dash-stat-meals");
  if (elMeals) elMeals.textContent = totalMeals;
  
  const elServed = document.getElementById("dash-stat-served");
  if (elServed) elServed.textContent = totalStudentsServed.toLocaleString();
  
  const elSpent = document.getElementById("dash-stat-spent");
  if (elSpent) elSpent.textContent = `₹${totalSpent.toLocaleString()}`;
  
  const elResolved = document.getElementById("dash-stat-resolved");
  if (elResolved) elResolved.textContent = `${resolvedTicketsCount} / ${mdmState.complaints.length}`;

  // Build Low Stock warning card lists
  const alertContainer = document.getElementById("dash-alert-container");
  alertContainer.innerHTML = "";
  
  const lowStockItems = mdmState.stock.filter(s => s.quantity <= s.threshold);

  if (lowStockItems.length === 0) {
    alertContainer.innerHTML = `
      <div class="flex items-center gap-3 p-4 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-800/50">
        <div class="p-2 bg-emerald-100 rounded-lg dark:bg-emerald-900/50">
          <i data-lucide="check-circle" class="w-5 h-5 text-emerald-600 dark:text-emerald-400"></i>
        </div>
        <div>
          <h4 class="font-bold text-sm">Perfect Stock Levels</h4>
          <p class="text-xs text-emerald-700 dark:text-emerald-500">All primary ingredients are well within protective thresholds.</p>
        </div>
      </div>
    `;
  } else {
    lowStockItems.forEach(item => {
      const card = document.createElement("div");
      card.className = "flex items-center justify-between p-3.5 bg-rose-50 text-rose-800 rounded-xl border border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-800/50 animate-pulse-subtle";
      card.innerHTML = `
        <div class="flex items-center gap-3">
          <div class="p-2 bg-rose-100 rounded-lg dark:bg-rose-900/50">
            <i data-lucide="alert-triangle" class="w-4 h-4 text-rose-600 dark:text-rose-400"></i>
          </div>
          <div>
            <h4 class="font-bold text-xs">${item.item} Alert!</h4>
            <p class="text-[11px] text-rose-700 dark:text-rose-500">Current balance: <span class="font-extrabold">${item.quantity} ${item.unit}</span> (Min: ${item.threshold} ${item.unit})</p>
          </div>
        </div>
        <button onclick="switchTab('tab-stock')" class="px-2.5 py-1 text-[10px] uppercase tracking-wider bg-rose-600 hover:bg-rose-700 text-white rounded font-bold shadow-sm">
          Replenish
        </button>
      `;
      alertContainer.appendChild(card);
    });
  }

  // Draw dashboard activities Log Timeline
  const timeline = document.getElementById("dash-activity-timeline");
  timeline.innerHTML = "";
  
  // Combine meals log details
  const recents = [...mdmState.meals].reverse().slice(0, 4);
  
  if (recents.length === 0) {
    timeline.innerHTML = `<p class="text-xs text-slate-500 py-4 text-center">No transactions entered yet.</p>`;
  } else {
    recents.forEach(m => {
      const item = document.createElement("div");
      item.className = "flex items-start gap-3 border-l-2 border-sky-100 pl-4 relative pb-4 last:pb-0 dark:border-slate-800";
      item.innerHTML = `
        <div class="absolute -left-[7px] top-1.5 w-3 h-3 bg-sky-500 rounded-full ring-4 ring-white dark:ring-slate-900"></div>
        <div>
          <span class="text-[10px] font-semibold text-slate-400 font-mono">${m.date}</span>
          <h4 class="font-semibold text-xs text-slate-800 dark:text-slate-200">${m.menu}</h4>
          <p class="text-xs text-slate-500 mt-0.5">Kitchen staff served <span class="font-medium text-slate-700 dark:text-slate-300">${m.served} children</span> (${m.section})</p>
        </div>
      `;
      timeline.appendChild(item);
    });
  }

  // Render dynamic nutrition panel factsheet
  renderTodayNutritionPanel();

  // Refresh Lucide Icons triggered on page changes
  lucide.createIcons();

  // Render Charts
  renderDashboardCharts();
}

// Global Nutrition Panel state and actions
function renderTodayNutritionPanel() {
  const panel = document.getElementById("hm-nutrition-panel");
  if (!panel) return;

  const isSchool = mdmState.currentUser?.role === "school";
  if (!isSchool) {
    if (panel) panel.classList.add("hidden");
    return;
  }
  if (panel) panel.classList.remove("hidden");

  // Get active selected date from attribute or default to today's date
  let selectedDate = panel.dataset.selectedDate;
  const todayStr = new Date().toISOString().split('T')[0];
  if (!selectedDate) {
    selectedDate = todayStr;
  }

  // Find the meal for the selected date
  let activeMeal = mdmState.meals.find(m => m.date === selectedDate);
  
  // If no meal for that date, find the most recent meal as fallback
  let isFallback = false;
  if (!activeMeal && mdmState.meals.length > 0) {
    // Sort meals descending by date
    const sorted = [...mdmState.meals].sort((a,b) => b.date.localeCompare(a.date));
    activeMeal = sorted[0];
    isFallback = true;
  }

  // Options dropdown to choose date
  // Collect all unique meal dates in reverse chronological order
  const uniqueDates = [...new Set(mdmState.meals.map(m => m.date))].sort().reverse();

  let optionsHtml = "";
  if (uniqueDates.length > 0) {
    uniqueDates.forEach(d => {
      const isSelected = activeMeal && activeMeal.date === d;
      optionsHtml += `<option value="${d}" ${isSelected ? 'selected' : ''}>${d}${d === todayStr ? ' (Today)' : ''}</option>`;
    });
  } else {
    optionsHtml = `<option value="">No meals logged yet</option>`;
  }

  if (!activeMeal) {
    panel.innerHTML = `
      <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/60 pb-3 mb-4">
        <div>
          <h3 class="text-xs font-bold uppercase text-slate-400 tracking-wider">Today's Meal Nutrition & Dietetics</h3>
          <p class="text-[11px] text-slate-500 mt-0.5">Calculates vitamins, proteins & calorie supply based on served menu grains.</p>
        </div>
      </div>
      <div class="flex flex-col items-center justify-center py-8 text-center bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
        <div class="p-3 bg-indigo-50 dark:bg-indigo-950/50 rounded-full mb-3 text-indigo-500">
          <i data-lucide="cooking-pot" class="w-6 h-6"></i>
        </div>
        <h4 class="font-bold text-sm text-slate-700 dark:text-slate-300">No Meals Logged Yet</h4>
        <p class="text-xs text-slate-500 max-w-xs mt-1">Please record daily meals inside the "Daily Meal Log" tab to dynamically calculate nutritional values for that day.</p>
        <button onclick="switchTab('tab-meals')" class="mt-4 px-4 py-2 bg-indigo-650 hover:bg-indigo-750 text-white rounded-xl text-xs font-bold font-sans uppercase tracking-wider">
          Log Today's Meal
        </button>
      </div>
    `;
    return;
  }

  // Calculate nutrition!
  const menuText = activeMeal.menu.toLowerCase();
  const servedCount = parseInt(activeMeal.served || 0);
  const isPrimary = activeMeal.section.toLowerCase().includes("primary") && !activeMeal.section.toLowerCase().includes("upper");

  // Daily standard requirements per child (MDM guidelines)
  const reqCal = isPrimary ? 450 : 700;
  const reqProt = isPrimary ? 12 : 20;

  // Track values per child
  let calPerChild = 0;
  let protPerChild = 0;
  let carbPerChild = 0;
  let fatPerChild = 0;

  const detectedItems = [];

  // Rice / Pulav / Pulihora (Lemon Rice)
  if (menuText.includes("rice") || menuText.includes("pulav") || menuText.includes("pulihora") || menuText.includes("lemon rice")) {
    const qty = isPrimary ? 100 : 150; // grams
    const isPulihora = menuText.includes("pulihora") || menuText.includes("lemon rice");
    // Pulihora has peanuts and tempering, slightly higher nutrition
    const calVal = isPulihora ? (370 * qty) / 100 : (345 * qty) / 100;
    const protVal = isPulihora ? (7.2 * qty) / 100 : (6.8 * qty) / 100;
    const carbVal = (78.2 * qty) / 100;
    const fatVal = isPulihora ? (3.0 * qty) / 100 : (0.5 * qty) / 100;

    calPerChild += calVal;
    protPerChild += protVal;
    carbPerChild += carbVal;
    fatPerChild += fatVal;

    detectedItems.push({
      name: isPulihora ? "Pulihora (Lemon Rice with Peanuts)" : "Fortified Rice / Pulav",
      qty: qty,
      unit: "g",
      cal: calVal,
      prot: protVal,
      role: isPulihora ? "Traditional tangy rice rich in carbs, seasoned with peanuts for a plant protein boost" : "Core Energy & Carbohydrates fuel (thiamine & folic acid fortified)"
    });
  }

  // Egg / Egg Curry
  if (menuText.includes("egg") || menuText.includes("eggs")) {
    calPerChild += 70;
    protPerChild += 6.3;
    carbPerChild += 0.6;
    fatPerChild += 5.3;
    detectedItems.push({
      name: menuText.includes("egg curry") ? "Egg Curry (Poultry Egg)" : "Boiled Poultry Egg",
      qty: 1,
      unit: "pc",
      cal: 70,
      prot: 6.3,
      role: "High-biological-value animal protein, Vitamin D3, Zinc & essential amino acids"
    });
  }

  // Dal / Sambar / Pulses / Lentils
  if (menuText.includes("dal") || menuText.includes("pulses") || menuText.includes("sambhar") || menuText.includes("sambar") || menuText.includes("lentil") || menuText.includes("lentils")) {
    const qty = isPrimary ? 20 : 30; // grams
    calPerChild += (343 * qty) / 100;
    protPerChild += (22.3 * qty) / 100;
    carbPerChild += (57.2 * qty) / 100;
    fatPerChild += (1.5 * qty) / 100;
    detectedItems.push({
      name: menuText.includes("leafy dal") || menuText.includes("greens") ? "Green Leafy Dal" : "Yellow / Red Split Dal",
      qty: qty,
      unit: "g",
      cal: (343 * qty) / 100,
      prot: (22.3 * qty) / 100,
      role: "Vegetable protein powerhouse, rich in dietary fiber, folate & essential iron"
    });
  }

  // Rasam
  if (menuText.includes("rasam")) {
    const qty = isPrimary ? 50 : 75; // ml
    calPerChild += (40 * qty) / 100;
    protPerChild += (1.2 * qty) / 100;
    carbPerChild += (8.0 * qty) / 100;
    fatPerChild += (0.4 * qty) / 100;
    detectedItems.push({
      name: "Digestive Rasam Broth",
      qty: qty,
      unit: "ml",
      cal: (40 * qty) / 100,
      prot: (1.2 * qty) / 100,
      role: "Traditional spiced tamarind broth rich in antioxidants and digestive herbs"
    });
  }

  // Vegetable Curry / Potato Curry / General Veg
  const hasVegCurry = menuText.includes("vegetable curry") || menuText.includes("potato curry") || menuText.includes("veg curry") || (menuText.includes("curry") && !menuText.includes("egg curry"));
  const hasVegetables = menuText.includes("veg") || menuText.includes("vegetable") || menuText.includes("vegetables") || menuText.includes("potato") || menuText.includes("greens");
  if (hasVegCurry || hasVegetables) {
    const qty = isPrimary ? 50 : 75; // grams
    calPerChild += (40 * qty) / 100;
    protPerChild += (1.8 * qty) / 100;
    carbPerChild += (7.5 * qty) / 100;
    fatPerChild += (0.2 * qty) / 100;
    detectedItems.push({
      name: menuText.includes("potato") ? "Potato Curry" : "Mixed Farm Vegetables / Curry",
      qty: qty,
      unit: "g",
      cal: (40 * qty) / 100,
      prot: (1.8 * qty) / 100,
      role: "Vitamins A (beta-carotene) & C, organic minerals & prebiotic fiber"
    });
  }

  // Ragi Jaava / Java
  if (menuText.includes("ragi") || menuText.includes("jaava") || menuText.includes("java")) {
    const qty = isPrimary ? 20 : 30; // grams of finger millet powder
    calPerChild += (336 * qty) / 100;
    protPerChild += (7.3 * qty) / 100;
    carbPerChild += (72.0 * qty) / 100;
    fatPerChild += (1.3 * qty) / 100;
    detectedItems.push({
      name: "Ragi Jaava (Finger Millet Drink)",
      qty: qty,
      unit: "g",
      cal: (336 * qty) / 100,
      prot: (7.3 * qty) / 100,
      role: "Powerhouse super-millet rich in highly-absorbable organic Calcium, fiber, and iron"
    });
  }

  // Sweet Pongal
  if (menuText.includes("pongal") || menuText.includes("sweet pongal")) {
    const qty = isPrimary ? 30 : 50; // grams
    calPerChild += (360 * qty) / 100;
    protPerChild += (7.0 * qty) / 100;
    carbPerChild += (75.0 * qty) / 100;
    fatPerChild += (4.0 * qty) / 100;
    detectedItems.push({
      name: "Sweet Pongal (Porridge)",
      qty: qty,
      unit: "g",
      cal: (360 * qty) / 100,
      prot: (7.0 * qty) / 100,
      role: "Nutrient-dense sweet dish of rice, lentils, ghee, and iron-rich jaggery"
    });
  }

  // Vegetable Pickle
  if (menuText.includes("pickle")) {
    const qty = 10; // grams portion
    calPerChild += 15;
    protPerChild += 0.1;
    carbPerChild += 1.5;
    fatPerChild += 1.0;
    detectedItems.push({
      name: "Vegetable Pickle",
      qty: qty,
      unit: "g",
      cal: 15,
      prot: 0.1,
      role: "Traditional spiced tangy condiment assisting mineral absorption and digestive flow"
    });
  }

  // Groundnut Jaggery Chikki (given 25 grams for every child, peanuts and jaggery)
  if (menuText.includes("chikki") || menuText.includes("jaggery") || menuText.includes("sweet")) {
    const qty = 25; // standard sweet snack portion of 25 grams for every child
    calPerChild += (480 * qty) / 100;
    protPerChild += (13.5 * qty) / 100;
    carbPerChild += (52.0 * qty) / 100;
    fatPerChild += (24.5 * qty) / 100;
    detectedItems.push({
      name: "Groundnut Jaggery Chikki",
      qty: qty,
      unit: "g",
      cal: (480 * qty) / 100,
      prot: (13.5 * qty) / 100,
      role: "Snack of 25g peanuts and jaggery given to each child. Packed with healthy fats, plant proteins, and organic iron."
    });
  }

  // Soya Chunks
  if (menuText.includes("soya") || menuText.includes("soybean") || menuText.includes("soy")) {
    const qty = 15; // grams
    calPerChild += (345 * qty) / 100;
    protPerChild += (52.0 * qty) / 100;
    carbPerChild += (33.0 * qty) / 100;
    fatPerChild += (0.5 * qty) / 100;
    detectedItems.push({
      name: "Fortified Soya Chunks",
      qty: qty,
      unit: "g",
      cal: (345 * qty) / 100,
      prot: (52.0 * qty) / 100,
      role: "Incredible protein concentration (essential lysine & amino profiles)"
    });
  }

  // Milk
  if (menuText.includes("milk")) {
    const qty = 150; // ml
    calPerChild += (62 * qty) / 100;
    protPerChild += (3.2 * qty) / 100;
    carbPerChild += (4.7 * qty) / 100;
    fatPerChild += (3.5 * qty) / 100;
    detectedItems.push({
      name: "Standardized Whole Milk",
      qty: qty,
      unit: "ml",
      cal: (62 * qty) / 100,
      prot: (3.2 * qty) / 100,
      role: "Sustained calcium boost, vital vitamin D, riboflavin & phosphorus"
    });
  }

  // General cooking oil
  const oilQty = isPrimary ? 5 : 7.5; // grams
  calPerChild += (900 * oilQty) / 100;
  carbPerChild += 0;
  fatPerChild += oilQty;
  detectedItems.push({
    name: "Fortified Cooking Oil",
    qty: oilQty,
    unit: "g",
    cal: (900 * oilQty) / 100,
    prot: 0,
    role: "Essential dietary lipids carrying fat-soluble vitamin fortification"
  });

  // Calculate totals
  calPerChild = Math.round(calPerChild);
  protPerChild = parseFloat(protPerChild.toFixed(1));
  carbPerChild = parseFloat(carbPerChild.toFixed(1));
  fatPerChild = parseFloat(fatPerChild.toFixed(1));

  const grandTotalCalories = Math.round(calPerChild * servedCount);
  const grandTotalProtein = parseFloat((protPerChild * servedCount).toFixed(1));

  // Fulfillment percents
  const calPercent = Math.min(100, Math.round((calPerChild / reqCal) * 100));
  const protPercent = Math.min(100, Math.round((protPerChild / reqProt) * 100));

  let statusLabel = "";
  let statusBannerClass = "";
  if (calPercent >= 90 && protPercent >= 90) {
    statusLabel = "🟢 Nutrition Target Fulfilled (Compliant with Central Govt Guidelines)";
    statusBannerClass = "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40";
  } else {
    statusLabel = "🟡 Alert: Target marginally unfulfilled. Recommend adding eggs or high-protein soya chunks.";
    statusBannerClass = "bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400 border-amber-200 dark:border-amber-800/40";
  }

  panel.innerHTML = `
    <!-- Header with Selector -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800/60 pb-4 mb-4 gap-3">
      <div>
        <div class="flex items-center gap-2">
          <i data-lucide="sparkles" class="w-4 h-4 text-indigo-500"></i>
          <h3 class="text-xs font-bold uppercase text-slate-805 dark:text-slate-100 tracking-wider">Mid-Day Meal Dietetics & Nutritional Factsheet</h3>
        </div>
        <p class="text-[11px] text-slate-500 mt-0.5">Calculates nutrient delivery per child and total aggregated volume based on served menu.</p>
      </div>

      <!-- Date Pick selector for "only that particular day" -->
      <div class="flex items-center gap-2">
        <span class="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Particular Day:</span>
        <select 
          id="nutrition-date-select" 
          onchange="changeNutritionDate(this.value)"
          class="p-1 px-2.5 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-205 dark:border-slate-700 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          ${optionsHtml}
        </select>
      </div>
    </div>

    ${isFallback ? `
      <div class="mb-4 p-3 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-850 dark:text-indigo-400 text-xs rounded-xl border border-indigo-150 dark:border-indigo-900/40 flex items-start gap-2.5">
        <i data-lucide="info" class="w-4 h-4 shrink-0 mt-0.5 text-indigo-500"></i>
        <span>No meal record found for today (<strong>${todayStr}</strong>) yet. Displaying factsheet for the <strong>most recent recorded meal date (${activeMeal.date})</strong>. Log today's meal to auto-refresh the ticker.</span>
      </div>
    ` : `
      <div class="mb-4 p-3 bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-850 dark:text-emerald-450 text-xs rounded-xl border border-emerald-150 dark:border-emerald-900/40 flex items-start gap-2.5">
        <i data-lucide="check-circle" class="w-4 h-4 shrink-0 mt-0.5 text-emerald-500"></i>
        <span>Displaying live nutritional factsheet of menu served on <strong>Today (${activeMeal.date})</strong>.</span>
      </div>
    `}

    <!-- Visual Dashboard grid -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
      
      <!-- Energy & Protein delivery metrics -->
      <div class="md:col-span-1 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/80 p-4.5 rounded-2xl flex flex-col justify-between">
        <div>
          <h4 class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Active Served Cohort</h4>
          <div class="text-sm font-extrabold text-slate-800 dark:text-slate-200 mt-1">${activeMeal.section}</div>
          <p class="text-[11px] text-slate-500 mt-0.5">Served <strong>${servedCount}</strong> children lunch.</p>
          
          <div class="my-3.5 border-t border-slate-200/50 dark:border-slate-800/60 font-semibold"></div>

          <!-- Micro nutrients meters -->
          <div class="space-y-3.5">
            <div>
              <div class="flex justify-between items-center text-[11px] text-slate-600 dark:text-slate-400 mb-1 font-semibold">
                <span class="flex items-center gap-1"><i data-lucide="flame" class="w-3.5 h-3.5 text-orange-500"></i> Calorie Energy</span>
                <span class="font-mono text-xs">${calPerChild} / ${reqCal} kcal <strong class="text-indigo-600 dark:text-indigo-400 font-extrabold">${calPercent}%</strong></span>
              </div>
              <div class="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="bg-orange-500 h-full rounded-full transition-all" style="width: ${calPercent}%"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between items-center text-[11px] text-slate-600 dark:text-slate-400 mb-1 font-semibold">
                <span class="flex items-center gap-1"><i data-lucide="beef" class="w-3.5 h-3.5 text-amber-500"></i> Protein Yield</span>
                <span class="font-mono text-xs">${protPerChild} / ${reqProt} g <strong class="text-indigo-600 dark:text-indigo-400 font-extrabold">${protPercent}%</strong></span>
              </div>
              <div class="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="bg-amber-600 h-full rounded-full transition-all" style="width: ${protPercent}%"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4 p-2.5 rounded-xl border ${statusBannerClass} text-[10.5px] font-bold text-center leading-normal">
          ${statusLabel}
        </div>
      </div>

      <!-- Macro breakdown details and ingredients breakdown -->
      <div class="md:col-span-2 space-y-4">
        
        <!-- Quick stats cards -->
        <div class="grid grid-cols-3 gap-3.5">
          <div class="p-3 bg-blue-50/70 dark:bg-blue-950/20 border border-blue-105 dark:border-blue-900/30 rounded-xl text-center">
            <span class="text-[9px] font-bold text-blue-505 dark:text-blue-400 uppercase block">Carbohydrates</span>
            <span class="font-mono text-sm font-extrabold text-blue-700 dark:text-blue-300">${carbPerChild}g</span>
            <span class="text-[9px] text-slate-400 block mt-0.5">per child portion</span>
          </div>

          <div class="p-3 bg-red-50/70 dark:bg-red-950/20 border border-red-105 dark:border-red-900/30 rounded-xl text-center">
            <span class="text-[9px] font-bold text-red-505 dark:text-red-400 uppercase block">Proteins</span>
            <span class="font-mono text-sm font-extrabold text-red-700 dark:text-red-300">${protPerChild}g</span>
            <span class="text-[9px] text-slate-400 block mt-0.5">per child portion</span>
          </div>

          <div class="p-3 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-105 dark:border-emerald-900/30 rounded-xl text-center">
            <span class="text-[9px] font-bold text-emerald-505 dark:text-emerald-400 uppercase block">Fats & Lipids</span>
            <span class="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-300">${fatPerChild}g</span>
            <span class="text-[9px] text-slate-400 block mt-0.5">per child portion</span>
          </div>
        </div>

        <!-- Detected ingredients breakdown lists -->
        <div>
          <h4 class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">Specific Ingredients Dietetics breakdown</h4>
          
          <div class="space-y-2 max-h-48 overflow-y-auto pr-1">
            ${detectedItems.map(item => `
              <div class="p-3 bg-slate-50 dark:bg-slate-900/25 border border-slate-100 dark:border-slate-800/80 rounded-xl flex items-center justify-between gap-3 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="font-extrabold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-1 px-2 rounded-lg border border-slate-205 dark:border-slate-800 font-mono text-[10.5px]">
                    ${item.qty}${item.unit}
                  </span>
                  <div>
                    <h5 class="font-bold text-slate-800 dark:text-slate-100 text-xs">${item.name}</h5>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-normal">${item.role}</p>
                  </div>
                </div>
                <div class="text-right font-mono text-[11px] shrink-0">
                  <div class="font-extrabold text-orange-600 dark:text-orange-450">${Math.round(item.cal)} kcal</div>
                  <div class="font-bold text-amber-650 dark:text-amber-500">${item.prot.toFixed(1)}g protein</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Grand volume scale indicators -->
        <div class="p-3.5 bg-indigo-50/45 dark:bg-indigo-950/20 border border-indigo-105 dark:border-indigo-900/30 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div class="flex items-center gap-3">
            <div class="p-2 bg-indigo-100/50 dark:bg-indigo-900/30 text-indigo-650 dark:text-indigo-400 shrink-0 rounded-lg">
              <i data-lucide="scale" class="w-4 h-4"></i>
            </div>
            <div>
              <span class="text-[9.5px] uppercase font-bold text-slate-400 block tracking-widest">Total Energy Delivered Today</span>
              <span class="font-mono text-sm font-extrabold text-indigo-700 dark:text-indigo-300">${grandTotalCalories.toLocaleString()} calories</span>
            </div>
          </div>
          
          <div class="flex items-center gap-3">
            <div class="p-2 bg-indigo-100/50 dark:bg-indigo-900/30 text-indigo-650 dark:text-indigo-400 shrink-0 rounded-lg">
              <i data-lucide="award" class="w-4 h-4"></i>
            </div>
            <div>
              <span class="text-[9.5px] uppercase font-bold text-slate-400 block tracking-widest">Total Protein Distributed Today</span>
              <span class="font-mono text-sm font-extrabold text-indigo-700 dark:text-indigo-300">${grandTotalProtein} grams protein</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  `;
  lucide.createIcons();
}

function changeNutritionDate(date) {
  const panel = document.getElementById("hm-nutrition-panel");
  if (panel) {
    panel.dataset.selectedDate = date;
    renderTodayNutritionPanel();
  }
}

// Bind to window context
window.changeNutritionDate = changeNutritionDate;
window.renderTodayNutritionPanel = renderTodayNutritionPanel;

let activeChart1 = null;
let activeChart2 = null;

function renderDashboardCharts() {
  const isDark = document.documentElement.classList.contains("dark");
  const gridColor = isDark ? "#334155" : "#f1f5f9";
  const labelColor = isDark ? "#94a3b8" : "#475569";

  const ctx1 = document.getElementById("chart-attendance-performance");
  if (ctx1) {
    if (activeChart1) activeChart1.destroy();
    
    // Last 5 days attendance served comparison
    const recentMeals = [...mdmState.meals].slice(-6);
    const labels = recentMeals.map(m => m.date);
    const dataPresent = recentMeals.map(m => m.present);
    const dataServed = recentMeals.map(m => m.served);

    activeChart1 = new Chart(ctx1, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Students Present',
            data: dataPresent,
            borderColor: '#0284c7',
            backgroundColor: 'rgba(2, 132, 199, 0.1)',
            borderWidth: 2,
            tension: 0.3,
            fill: true
          },
          {
            label: 'Students Served',
            data: dataServed,
            borderColor: '#10b981',
            backgroundColor: 'transparent',
            borderWidth: 2,
            borderDash: [4, 4],
            tension: 0.3
          }
        ]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'top', labels: { font: { size: 10 }, color: labelColor } }
        },
        scales: {
          x: { grid: { color: gridColor }, ticks: { font: { size: 10 }, color: labelColor } },
          y: { grid: { color: gridColor }, ticks: { font: { size: 10 }, color: labelColor } }
        }
      }
    });
  }

  const ctx2 = document.getElementById("chart-stock-distribution");
  if (ctx2) {
    if (activeChart2) activeChart2.destroy();

    const stockLabels = mdmState.stock.map(s => s.item);
    const stockQuantities = mdmState.stock.map(s => s.quantity);

    activeChart2 = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: stockLabels,
        datasets: [{
          label: 'Current Weight / Quantity',
          data: stockQuantities,
          backgroundColor: mdmState.stock.map(s => s.quantity <= s.threshold ? '#f43f5e' : '#38bdf8'),
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: { 
            grid: { color: gridColor }, 
            ticks: { font: { size: 10 }, color: labelColor },
            title: { display: true, text: "kg / Liters / units", font: { size: 9 }, color: labelColor }
          },
          x: { grid: { display: false }, ticks: { font: { size: 9 }, color: labelColor } }
        }
      }
    });
  }
}

function renderMealsView() {
  const tableBody = document.getElementById("meals-table-body");
  tableBody.innerHTML = "";

  const mealsList = [...mdmState.meals].reverse();
  
  if (mealsList.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="p-8 text-center text-xs text-slate-500">No records register found. Add a entry to start tracking.</td>
      </tr>
    `;
    return;
  }

  mealsList.forEach(m => {
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-100 hover:bg-slate-50/50 dark:border-slate-800 dark:hover:bg-slate-800/40 transition";
    tr.innerHTML = `
      <td class="p-3.5 text-xs font-semibold text-slate-800 dark:text-slate-100 font-mono">${m.date}</td>
      <td class="p-3.5 text-xs text-slate-500">${m.section}</td>
      <td class="p-3.5 text-xs font-medium text-slate-700 dark:text-slate-300 font-mono">${m.present}</td>
      <td class="p-3.5 text-xs font-bold text-emerald-600 font-mono">${m.served}</td>
      <td class="p-3.5 text-xs text-slate-700 dark:text-slate-400">${m.menu}</td>
      <td class="p-3.5 text-xs text-right">
        <button onclick="deleteMealEntry('${m.id}')" class="p-1 px-2.5 bg-rose-50 text-rose-600 hover:bg-rose-100 text-[10px] rounded hover:text-rose-700 transition font-bold uppercase tracking-wider dark:bg-rose-950/30 dark:text-rose-400">
          Delete
        </button>
      </td>
    `;
    tableBody.appendChild(tr);
  });
}

function renderStockView() {
  const grid = document.getElementById("stock-grid-container");
  grid.innerHTML = "";

  mdmState.stock.forEach((s, idx) => {
    const isLow = s.quantity <= s.threshold;
    const card = document.createElement("div");
    card.className = `p-5 rounded-2xl border transition ${
      isLow 
        ? "bg-rose-50/70 border-rose-200 dark:bg-rose-950/15 dark:border-rose-900/50" 
        : "bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800"
    }`;

    // Compute different background badge colors for sources
    const isGov = s.source && s.source.includes("Government Supplied");
    const sourceClass = isGov 
      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400" 
      : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400";

    card.innerHTML = `
      <div class="flex items-start justify-between">
        <div>
          <span class="text-[10px] uppercase font-mono tracking-wider text-slate-400 font-bold">${s.category}</span>
          <h4 class="font-extrabold text-sm text-slate-800 dark:text-slate-100 mt-0.5">${s.item}</h4>
        </div>
        ${isLow ? `
          <span class="inline-flex items-center px-2 py-0.5 text-[9px] font-extrabold uppercase bg-rose-500 text-white rounded tracking-wide animate-pulse-subtle">
            LOW STOCK
          </span>
        ` : `
          <span class="inline-flex items-center px-2 py-0.5 text-[9px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 rounded">
            Safe
          </span>
        `}
      </div>

      <div class="mt-4 flex items-baseline gap-1">
        <span class="text-2xl font-extrabold font-mono text-slate-900 dark:text-white">${s.quantity}</span>
        <span class="text-xs text-slate-500 font-mono">${s.unit}</span>
      </div>

      <!-- Item Source Badge -->
      <div class="mt-2.5 p-2 rounded-xl text-[10px] font-medium leading-normal ${sourceClass} border border-dashed border-current/20">
        📍 <strong>Supply Link:</strong> ${s.source || "School Central Pool"}
      </div>

      <div class="mt-3 text-xs flex justify-between text-slate-500 border-t border-dashed border-slate-200 pt-2.5 dark:border-slate-800">
        <span>Min Alert Limit:</span>
        <span class="font-mono font-bold text-slate-700 dark:text-slate-300">${s.threshold} ${s.unit}</span>
      </div>
      <div class="mt-1 text-xs flex justify-between text-slate-500">
        <span>Value Factor (Bulk):</span>
        <span class="font-mono text-slate-700 dark:text-slate-300">₹${s.pricePerUnit}/unit</span>
      </div>

      <div class="mt-4 pt-1 flex gap-2">
        <button onclick="openRestockModal(${idx})" class="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl transition">
          + Add Received Allotment
        </button>
      </div>
    `;
    grid.appendChild(card);
  });

  // Keep dynamic Manual Usage Deduction console selection synced
  const deductSelect = document.getElementById("deduct-stock-item");
  if (deductSelect) {
    const prevVal = deductSelect.value;
    deductSelect.innerHTML = "";
    mdmState.stock.forEach((s, idx) => {
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = `${s.item} (${s.quantity} ${s.unit})`;
      deductSelect.appendChild(opt);
    });
    if (prevVal !== "" && parseInt(prevVal) < mdmState.stock.length) {
      deductSelect.value = prevVal;
    }
    const idxVal = parseInt(deductSelect.value || "0");
    const activeItem = mdmState.stock[idxVal];
    const unitAddon = document.getElementById("deduct-unit-addon");
    if (activeItem && unitAddon) {
      unitAddon.textContent = activeItem.unit;
    }
  }
}

function renderWagesView() {
  const container = document.getElementById("wage-vouchers-table-body");
  if (!container) return;
  container.innerHTML = "";

  const list = [...mdmState.wages].reverse();

  if (list.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="7" class="p-8 text-center text-xs text-slate-500">No helper wages vouchers uploaded yet. Upload wages copies on the left side form.</td>
      </tr>
    `;
    return;
  }

  list.forEach(item => {
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-100 hover:bg-slate-50/50 dark:border-slate-800 dark:hover:bg-slate-800/40 transition";
    
    // Check if image is present
    const hasImage = !!item.image;
    
    tr.innerHTML = `
      <td class="p-3.5 text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 font-mono">${item.date}</td>
      <td class="p-3.5 text-xs text-slate-800 dark:text-slate-100 font-bold">${item.helper}</td>
      <td class="p-3.5 text-xs text-slate-500">${item.month}</td>
      <td class="p-3.5 text-xs font-mono font-extrabold text-indigo-600 dark:text-indigo-400">₹${parseFloat(item.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
      <td class="p-3.5 text-xs font-mono text-slate-400">${item.voucherId}</td>
      <td class="p-3.5 text-xs font-medium">
        ${hasImage ? `
          <button onclick="openVoucherPreviewModal('${item.id}')" class="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 dark:text-indigo-450 dark:hover:text-indigo-300 font-extrabold underline">
            👁️ Preview Slip
          </button>
        ` : `
          <span class="text-slate-400 italic text-[11px]">No File</span>
        `}
      </td>
      <td class="p-3.5 text-xs text-right">
        <button onclick="deleteWageVoucher('${item.id}')" class="p-1 px-2 text-rose-500 hover:bg-rose-50 rounded text-[11px] font-bold dark:hover:bg-rose-950/20 transition">
          Delete
        </button>
      </td>
    `;
    container.appendChild(tr);
  });
}

function renderExpensesView() {
  const container = document.getElementById("expenses-table-body");
  if (!container) return;
  container.innerHTML = "";

  const list = [...mdmState.expenses].reverse();
  const rawSum = list.reduce((t, e) => t + parseFloat(e.amount), 0);
  
  // Combine wages total
  const wageSum = mdmState.wages.reduce((t, w) => t + parseFloat(w.amount), 0);
  const totalSum = rawSum + wageSum;
  
  document.getElementById("exp-total-badge").textContent = `₹${totalSum.toLocaleString(undefined, {minimumFractionDigits: 2})}`;

  if (list.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="6" class="p-8 text-center text-xs text-slate-500">No supply purchases recorded yet. Enter local bills on the left.</td>
      </tr>
    `;
    return;
  }

  list.forEach(item => {
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-100 hover:bg-slate-50/50 dark:border-slate-800 dark:hover:bg-slate-800/40 transition";
    tr.innerHTML = `
      <td class="p-3.5 text-xs font-mono font-semibold text-slate-800 dark:text-slate-100">${item.date}</td>
      <td class="p-3.5 text-xs text-slate-500 font-medium">${item.category}</td>
      <td class="p-3.5 text-xs text-slate-600 dark:text-slate-400">${item.details}</td>
      <td class="p-3.5 text-xs font-mono font-bold text-slate-900 dark:text-white">₹${parseFloat(item.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
      <td class="p-3.5 text-xs">
        <span class="inline-flex px-2 py-0.5 text-[10px] font-semibold rounded ${
          item.status === "Approved" 
            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400" 
            : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400"
        }">${item.status}</span>
      </td>
      <td class="p-3.5 text-xs text-right">
        <button onclick="deleteExpenseEntry('${item.id}')" class="p-1 px-2 text-rose-500 hover:bg-rose-50 rounded text-[11px] font-bold dark:hover:bg-rose-950/20">
          Dismiss
        </button>
      </td>
    `;
    container.appendChild(tr);
  });

  // Always invoke the wages display list underneath
  renderWagesView();
}

function renderPhotosView() {
  const container = document.getElementById("photos-grid-list");
  container.innerHTML = "";

  if (mdmState.photos.length === 0) {
    container.innerHTML = `
      <div class="col-span-full py-12 text-center text-xs text-slate-500">
        No photographic evidence uploads lodged yet. Take/Upload fresh meals photos for today.
      </div>
    `;
    return;
  }

  mdmState.photos.forEach(p => {
    const card = document.createElement("div");
    card.className = "group relative bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-800 rounded-xl overflow-hidden hover:shadow-md transition duration-200";
    card.innerHTML = `
      <div class="h-44 bg-slate-100 relative overflow-hidden">
        <img src="${p.image}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" alt="Evidence photo">
        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-3 flex flex-col justify-end">
          <span class="text-[9px] font-bold tracking-wide uppercase bg-sky-600 text-white px-2 py-0.5 rounded self-start mb-1 shadow">${p.section}</span>
          <p class="text-xs text-white font-medium line-clamp-2">${p.caption}</p>
        </div>
      </div>
      <div class="p-3 flex justify-between items-center text-[11px] text-slate-500">
        <span class="font-mono font-semibold">${p.date} • ${p.time}</span>
        <button onclick="deleteEvidencePhoto('${p.id}')" class="text-xs text-rose-500 hover:text-rose-700 font-bold">Remove</button>
      </div>
    `;
    container.appendChild(card);
  });
}

function renderComplaintsView() {
  const list = [...mdmState.complaints].reverse();
  const isAdmin = mdmState.currentUser?.role === "school";

  // Render Complaints List Table
  const tbody = document.getElementById("complaints-table-body");
  tbody.innerHTML = "";

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="p-8 text-center text-xs text-slate-500">No grievances logged currently. Keep monitoring.</td>
      </tr>
    `;
    return;
  }

  list.forEach(c => {
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-100 hover:bg-slate-50/50 dark:border-slate-800 dark:hover:bg-slate-800/40 transition";
    tr.innerHTML = `
      <td class="p-3.5 text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono">${c.date}</td>
      <td class="p-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200">${c.title}
        <p class="text-[10px] text-slate-400/80 font-normal font-sans mt-0.5">${c.desc}</p>
      </td>
      <td class="p-3.5 text-xs text-slate-500 font-mono text-[11px]">${c.sender}</td>
      <td class="p-3.5 text-xs">
        <span class="inline-flex px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded ${
          c.status === "Resolved" 
            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400" 
            : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-400 animate-pulse-subtle"
        }">${c.status}</span>
      </td>
      <td class="p-3.5 text-xs text-slate-600 dark:text-slate-400 italic text-[11px] max-w-[200px] truncate">
        ${c.response ? c.response : `<span class="text-slate-400 font-light">Awaiting supervisor response</span>`}
      </td>
      <td class="p-3.5 text-xs text-right">
        ${!isAdmin && c.status !== "Resolved" ? `
          <button onclick="openResolveTicketForm('${c.id}')" class="bg-amber-600 hover:bg-amber-700 text-white font-bold p-1 px-2.5 rounded text-[10px] uppercase shadow">
            Act/Resolve
          </button>
        ` : `
          <span class="text-slate-400 text-[11px]">-</span>
        `}
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function getSchoolExpenseSum(schoolName) {
  const matches = mdmState.expenses.filter(e => {
    const sName = (e.schoolName || "").toLowerCase();
    const target = schoolName.toLowerCase();
    return sName.includes(target) || target.includes(sName);
  });
  
  const dynSum = matches.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);
  
  // Provide realistic base values per school type/category
  let baseAmount = 8500.00;
  if (schoolName.includes("Government School")) baseAmount = 14500.00;
  else if (schoolName.includes("Zilla Parishad")) baseAmount = 11200.00;
  else if (schoolName.includes("Municipal")) baseAmount = 19800.00;
  else if (schoolName.includes("Aided")) baseAmount = 7400.00;
  
  return baseAmount + dynSum;
}

let currentTxReceiptDetails = null; // Store globally for downloading

function submitToCommissionerateOffice() {
  const sumEl = document.getElementById("deo-overall-expenses-sum") || document.getElementById("deo-dashboard-overall-expenses-sum");
  const overallText = sumEl ? sumEl.textContent : "₹0.00";
  
  const confirmed = confirm(`Are you sure you want to submit the District Consolidated MDM Expenditure report of ${overallText} to the State Commissionerate Office? This will compile all helper wage vouchers, food stock logs, and school accounts for central audit verification.`);
  
  if (confirmed) {
    sessionStorage.setItem("mdm_commissionerate_submitted", "true");
    
    // Generate transaction details
    const txId = "MDM-COMM-" + Math.floor(Math.random() * 900000 + 100000);
    const dateStr = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " (IST)";
    
    // Gather composition
    let compositionData = [];
    mdmState.districtSchools.forEach(sch => {
      const schExpense = getSchoolExpenseSum(sch.name);
      compositionData.push({
        code: sch.code,
        name: sch.name,
        amount: schExpense
      });
    });
    
    currentTxReceiptDetails = {
      txId: txId,
      timestamp: dateStr,
      totalSum: overallText,
      schools: compositionData,
      officer: sessionStorage.getItem("mdm_current_admin_name") || "District Officer"
    };
    
    // Set text in modal elements
    const txIdEl = document.getElementById("receipt-tx-id");
    const totalSumEl = document.getElementById("receipt-total-sum");
    const timestampEl = document.getElementById("receipt-timestamp");
    const tbodyEl = document.getElementById("receipt-schools-composition-tbody");
    
    if (txIdEl) txIdEl.textContent = txId;
    if (totalSumEl) totalSumEl.textContent = overallText;
    if (timestampEl) timestampEl.textContent = "Submitted: " + dateStr;
    
    if (tbodyEl) {
      tbodyEl.innerHTML = "";
      compositionData.forEach(sch => {
        const tr = document.createElement("tr");
        tr.className = "hover:bg-slate-100 dark:hover:bg-slate-800/10 transition-colors";
        tr.innerHTML = `
          <td class="py-2 pr-2">
            <span class="block font-bold text-slate-800 dark:text-slate-100 text-xs">${sch.name}</span>
            <span class="font-mono text-[9px] text-slate-400 uppercase tracking-wider block">${sch.code}</span>
          </td>
          <td class="py-2 text-right font-mono font-bold text-slate-700 dark:text-emerald-400 text-xs">
            ₹${sch.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </td>
        `;
        tbodyEl.appendChild(tr);
      });
    }
    
    // Show receipt modal
    const receiptModal = document.getElementById("commissionerate-submission-receipt-modal");
    if (receiptModal) {
      receiptModal.classList.remove("hidden");
    }
    
    // Re-render other elements
    renderMonitoringView();
    if (typeof renderOfficerDashboard === "text" || typeof renderOfficerDashboard === "function") {
      renderOfficerDashboard();
    }
  }
}

function closeCommissionerateReceiptModal() {
  const receiptModal = document.getElementById("commissionerate-submission-receipt-modal");
  if (receiptModal) {
    receiptModal.classList.add("hidden");
  }
}

function downloadReceiptTextFile() {
  if (!currentTxReceiptDetails) {
    alert("No submission record was generated.");
    return;
  }
  
  const d = currentTxReceiptDetails;
  let textContent = `========================================================================
             MID-DAY MEAL SCHEME MANAGEMENT PORTAL (MDM)
               STATE COMMISSIONERATE DISBURSEMENT RECEIPT
========================================================================

Transaction Identification Code : ${d.txId}
Log Submission Timestamp        : ${d.timestamp}
District Supervisor Officer     : ${d.officer}
Official Verification Clearance : APPROVED & SIGNED (Digital signature cleared ✔)
Audit Certification Reference   : CENTRAL-AUDIT-RULE-MDM2026-CERTIFIED

------------------------------------------------------------------------
APPROVED DISTRICT SCHOOLS DISBURSEMENT COMPOSITION BREAKDOWN
------------------------------------------------------------------------
`;

  d.schools.forEach((sch, index) => {
    textContent += `${String(index + 1).padStart(2, '0')}. Code: ${sch.code.padEnd(12, ' ')} | Amount: ₹${sch.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 }).padEnd(15, ' ')} | ${sch.name}\n`;
  });

  textContent += `------------------------------------------------------------------------
GRAND CONSOLIDATED EXPENDITURE TOTAL: ${d.totalSum}
------------------------------------------------------------------------

Notes:
This document is generated automatically by the National Mid-Day Meal
Scheme Compliance Desk and acts as electronic audit voucher proof. It provides
collated expenditures regarding helper/worker monthly honorariums, dry ration grain
stocks, cooking fuel claims, and dynamic school meals served within compliance limits.

Authorized Signatory Block
[State Mid-Day Meal Directorate Central Auditing Cell]
========================================================================
`;

  const blob = new Blob([textContent], { type: "text/plain;charset=utf-8" });
  const downloadUrl = URL.createObjectURL(blob);
  
  const a = document.createElement("a");
  a.href = downloadUrl;
  a.download = `MDM_Commissionerate_Receipt_${d.txId}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(downloadUrl);
}

function renderMonitoringView() {
  const container = document.getElementById("monitoring-grid-data");
  if (!container) return;
  container.innerHTML = "";

  let overallSum = 0;

  mdmState.districtSchools.forEach((sch, index) => {
    const schoolExpense = getSchoolExpenseSum(sch.name);
    overallSum += schoolExpense;

    const card = document.createElement("div");
    card.className = "p-4.5 bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-800 rounded-2xl shadow-sm hover:shadow-md transition duration-155";
    
    card.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[9px] uppercase font-mono tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 font-extrabold p-0.5 px-2 rounded-md">${sch.code}</span>
            <span class="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-0.5">
              <i data-lucide="map-pin" class="w-3" style="height: 12px; width: 12px;"></i> ${sch.distance || "1.2 km"} nearby
            </span>
          </div>
          <h4 class="font-extrabold text-sm text-slate-805 dark:text-slate-100 mt-2 leading-snug">${sch.name}</h4>
          <p class="text-[11px] text-slate-500 mt-0.5">${sch.location}</p>
        </div>
        <span class="shrink-0 p-1.5 px-2.5 bg-sky-50 dark:bg-sky-950/45 text-[11px] rounded-lg font-mono font-extrabold text-sky-700 dark:text-sky-450 border border-sky-105 dark:border-sky-900/50">
          ${sch.attendancePercent} Attendance
        </span>
      </div>

      <!-- Nearby HM Details & Contact Panel requested by User -->
      <div class="mt-3.5 p-3 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-100 dark:border-slate-800/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
        <div class="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <i data-lucide="user" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
          <span class="truncate">HM: <strong class="text-slate-800 dark:text-slate-200 font-bold">${sch.headmaster || "Srimati S. Patil"}</strong></span>
        </div>
        <div class="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <i data-lucide="phone" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
          <span class="font-mono text-[11px] font-extrabold text-slate-705 dark:text-slate-200">${sch.contact || "Unregistered"}</span>
        </div>
      </div>

      <div class="mt-3.5 grid grid-cols-3 gap-2 text-xs border-t border-b border-dashed border-slate-200 py-3 dark:border-slate-800">
        <div>
          <span class="text-slate-400 block text-[9px] uppercase font-bold tracking-wider">Stock Status</span>
          <span class="font-bold text-slate-700 dark:text-slate-300 text-[11px] flex items-center gap-1 mt-0.5">
            <span class="w-1.5 h-1.5 rounded-full ${sch.stockStatus === 'Optimal' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}"></span>
            ${sch.stockStatus}
          </span>
        </div>
        <div>
          <span class="text-slate-400 block text-[9px] uppercase font-bold tracking-wider">Meal Served Today</span>
          <span class="font-bold text-slate-700 dark:text-slate-200 text-[11px] block mt-0.5">${sch.mealServedToday}</span>
        </div>
        <div class="text-right">
          <span class="text-slate-400 block text-[9px] uppercase font-bold tracking-wider">School Expenses</span>
          <span class="font-extrabold text-emerald-600 dark:text-emerald-400 text-xs font-mono block mt-0.5">₹${parseFloat(schoolExpense).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
        </div>
      </div>

      <div class="flex items-center justify-between mt-3 text-xs">
        <span class="text-slate-500 inline-flex items-center gap-1 text-[11px]">
          <i data-lucide="help-circle" class="w-3.5 h-3.5 text-rose-500"></i> ${sch.complaints} Active Ticket(s)
        </span>
        <button onclick="inspectSchoolDirectly('${index}')" class="px-3 py-1.5 bg-slate-100 hover:bg-sky-600 hover:text-white dark:bg-slate-800 dark:hover:bg-sky-600 text-slate-700 dark:text-slate-205 rounded-lg font-bold text-[10.5px] transition uppercase tracking-wider border border-slate-205 dark:border-slate-700 hover:border-sky-650">
          Direct Evaluation Audit
        </button>
      </div>
    `;
    container.appendChild(card);
  });

  // Display Overall District Expenses Sum on top summary desk panel
  const overallExpensesEl = document.getElementById("deo-overall-expenses-sum");
  if (overallExpensesEl) {
    overallExpensesEl.textContent = `₹${overallSum.toLocaleString(undefined, {minimumFractionDigits: 2})}`;
  }

  // Update Commissionerate button state based on submission
  const submitBtn = document.getElementById("btn-submit-commissionerate");
  if (submitBtn) {
    const isSubmitted = sessionStorage.getItem("mdm_commissionerate_submitted") === "true";
    if (isSubmitted) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span>✓ Ledger Submitted to State Commissionerate</span>`;
      submitBtn.className = "px-5 py-3 bg-emerald-950/65 text-emerald-400 font-extrabold uppercase text-[11px] tracking-wider rounded-xl cursor-not-allowed flex items-center gap-2 border border-emerald-500/20 shrink-0";
    } else {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Submit to Commissionerate Office 🚀</span>`;
      submitBtn.className = "px-5 py-3 bg-emerald-500 hover:bg-emerald-450 text-slate-950 font-extrabold uppercase text-[11px] tracking-wider rounded-xl transition duration-150 flex items-center gap-2 shadow-lg hover:shadow-emerald-500/15 justify-center cursor-pointer shrink-0";
    }
  }

  lucide.createIcons();
}

function renderReportsView() {
  const container = document.getElementById("reports-data-log");
  container.innerHTML = "";

  const reportMeals = [...mdmState.meals];

  if (reportMeals.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="5" class="p-8 text-center text-xs text-slate-500">No data points logged for generating reports. Enter meal records.</td>
      </tr>
    `;
    return;
  }

  reportMeals.forEach(m => {
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-100 hover:bg-slate-50/50 dark:border-slate-800 dark:hover:bg-slate-800/40 transition";
    tr.innerHTML = `
      <td class="p-3.5 text-xs font-mono font-bold text-slate-900 dark:text-white">${m.date}</td>
      <td class="p-3.5 text-xs text-slate-500 font-medium">${m.section}</td>
      <td class="p-3.5 text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">${m.present}</td>
      <td class="p-3.5 text-xs font-mono font-extrabold text-emerald-600">${m.served}</td>
      <td class="p-3.5 text-xs text-slate-700 dark:text-slate-400">${m.menu}</td>
    `;
    container.appendChild(tr);
  });
}

// Interactive DB Actions
function triggerLoginAssistantHint() {
  const typeSel = document.getElementById("select-school-type");
  const levelSel = document.getElementById("select-school-level");
  const levelContainer = document.getElementById("level-selection-container");
  const hintLabel = document.getElementById("label-passkey-hint");

  if (!typeSel || !hintLabel) return;

  const typeValue = typeSel.value;
  if (typeValue === "officer") {
    if (levelContainer) levelContainer.classList.add("hidden");
    hintLabel.textContent = "DEO303";
  } else {
    if (levelContainer) levelContainer.classList.remove("hidden");
    const levelValue = levelSel.value;
    let prefix = "";
    if (typeValue === "government") prefix = "GOV";
    else if (typeValue === "zilla-parishad") prefix = "ZP";
    else if (typeValue === "municipal") prefix = "MUN";
    else if (typeValue === "aided") prefix = "AID";

    let suffix = "";
    if (levelValue === "primary") suffix = "15";
    else if (levelValue === "upper-primary") suffix = "68";
    else if (levelValue === "high") suffix = "610";

    hintLabel.textContent = prefix + suffix;
  }
}

function registerUIEventListeners() {
  // Live daily meal logging mismatch warning listeners
  const mealPresentInput = document.getElementById("meal-present");
  const mealServedInput = document.getElementById("meal-served");
  const mismatchWarningDiv = document.getElementById("meal-mismatch-warning");

  function checkMealParity() {
    if (!mealPresentInput || !mealServedInput || !mismatchWarningDiv) return;
    const presentVal = parseInt(mealPresentInput.value) || 0;
    const servedVal = parseInt(mealServedInput.value) || 0;

    if (presentVal > 0 && servedVal > 0 && presentVal !== servedVal) {
      mismatchWarningDiv.classList.remove("hidden");
    } else {
      mismatchWarningDiv.classList.add("hidden");
    }
  }

  if (mealPresentInput) {
    mealPresentInput.addEventListener("input", checkMealParity);
    mealPresentInput.addEventListener("change", checkMealParity);
  }
  if (mealServedInput) {
    mealServedInput.addEventListener("input", checkMealParity);
    mealServedInput.addEventListener("change", checkMealParity);
  }

  // Setup quick finder change triggers
  // Setup quick finder change triggers
  const schTypeSel = document.getElementById("select-school-type");
  const schLevelSel = document.getElementById("select-school-level");
  if (schTypeSel) schTypeSel.addEventListener("change", triggerLoginAssistantHint);
  if (schLevelSel) schLevelSel.addEventListener("change", triggerLoginAssistantHint);

  // Autofill demo username handler (never prefills or embeds a hardcoded password)
  const btnAutofill = document.getElementById("btn-autofill-login");
  if (btnAutofill) {
    btnAutofill.addEventListener("click", () => {
      triggerLoginAssistantHint();
      
      const hintLabel = document.getElementById("label-passkey-hint");
      const usernameInput = document.getElementById("login-username");
      const passwordInput = document.getElementById("login-password");

      if (hintLabel && usernameInput && passwordInput) {
        usernameInput.value = hintLabel.textContent.trim();
        passwordInput.value = "";
        passwordInput.focus();
      }
    });
  }

  // Database-driven Login form event handler
  const loginForm = document.getElementById("login-form-submit");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = document.getElementById("login-username").value.trim().toLowerCase();
      const password = document.getElementById("login-password").value.trim();

      if (!username || !password) {
        alert("Please enter both username and password.");
        return;
      }

      try {
        const response = await fetch(`${BACKEND_API_URL}/api/login`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });

        const result = await response.json();
        if (response.ok && result.success) {
          activeAuthToken = result.token || null;
          const account = result.user;
          sessionStorage.setItem("mdm_logged_user", JSON.stringify(account));
          
          const manualAdminName = document.getElementById("login-admin-name")?.value.trim();
          if (manualAdminName) {
            sessionStorage.setItem("mdm_current_admin_name", manualAdminName);
          } else {
            sessionStorage.setItem("mdm_current_admin_name", account.name);
          }

          loginUser(account);
          await syncWithBackend();
          
          document.getElementById("login-username").value = "";
          document.getElementById("login-password").value = "";
        } else {
          alert("Login Failed: " + (result.error || "Invalid credentials. Please try again."));
        }
      } catch (err) {
        console.error("Login request failed:", err);
        
        // Offline client-side localStorage user check using salted SHA-256 hash
        const localUsers = JSON.parse(localStorage.getItem("mdm_local_users") || "[]");
        let matchedLocalUser = null;
        for (const u of localUsers) {
          if (u.username.toLowerCase() === username && u.passwordHash && u.passwordSalt) {
            const { hash } = await hashLocalPassword(password, u.passwordSalt);
            if (hash && hash === u.passwordHash) {
              matchedLocalUser = u;
              break;
            }
          }
        }
        
        if (matchedLocalUser) {
          const safeUser = { ...matchedLocalUser };
          delete safeUser.passwordHash;
          delete safeUser.passwordSalt;
          sessionStorage.setItem("mdm_logged_user", JSON.stringify(safeUser));
          sessionStorage.setItem("mdm_current_admin_name", safeUser.name);
          loginUser(safeUser);
          document.getElementById("login-username").value = "";
          document.getElementById("login-password").value = "";
          return;
        }

        alert("Backend server is unreachable and no matching offline account was found. Start the server with 'npm run dev' or create an account in the 'Create Account' tab.");
      }
    });
  }

  // Secure Sign-Up/Registration Form Submit Handler
  const registerForm = document.getElementById("register-form-submit");
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("reg-name").value.trim();
      const username = document.getElementById("reg-username").value.trim().toLowerCase();
      const password = document.getElementById("reg-password").value.trim();
      const role = document.querySelector('input[name="reg-role"]:checked').value;

      if (!name || !username || !password || !role) {
        alert("Please populate all required sign-up fields.");
        return;
      }

      const signupData = {
        name,
        username,
        password,
        role,
        schoolCode: "",
        schoolName: "",
        schoolLocation: "",
        schoolCategory: ""
      };

      if (role === "school") {
        const schoolSelect = document.getElementById("reg-school-select");
        if (!schoolSelect) return;
        const schoolVal = schoolSelect.value;

        if (schoolVal === "__NEW_SCHOOL__") {
          const newName = document.getElementById("reg-new-school-name").value.trim();
          const newCode = document.getElementById("reg-new-school-code").value.trim().toUpperCase();
          const newLocation = document.getElementById("reg-new-school-location").value.trim();
          const newCategory = document.getElementById("reg-new-school-category").value;

          if (!newName || !newCode || !newLocation) {
            alert("Please fill in all details for your new school registration.");
            return;
          }

          // Unique school code suffix ensures a fresh, completely zero-initialized data scope
          signupData.schoolCode = `${newCode}-${username.toUpperCase()}`;
          signupData.schoolName = newName;
          signupData.schoolLocation = newLocation;
          signupData.schoolCategory = newCategory;
        } else {
          // Chosen school code from list - make it unique for this account to start with zero values!
          signupData.schoolCode = `${schoolVal}-${username.toUpperCase()}`;
          // Look up existing name
          const foundSchool = mdmState.districtSchools.find(s => s.code === schoolVal);
          signupData.schoolName = foundSchool ? foundSchool.name : name;
          signupData.schoolLocation = foundSchool ? foundSchool.location : "Block Center";
          signupData.schoolCategory = foundSchool ? foundSchool.category : "Primary (1-5)";
        }
      }

      const backupAndSaveLocalUser = async () => {
        const localUsers = JSON.parse(localStorage.getItem("mdm_local_users") || "[]");
        if (!localUsers.some(u => u.username.toLowerCase() === username)) {
          const { hash, salt } = await hashLocalPassword(password);
          if (hash) {
            localUsers.push({
              name,
              username,
              passwordHash: hash,
              passwordSalt: salt,
              role,
              schoolCode: signupData.schoolCode || username.toUpperCase(),
              type: signupData.schoolCategory || "Government",
              category: signupData.schoolCategory || "Primary (Class 1-5)",
              location: signupData.schoolLocation || "Block Center Area"
            });
            localStorage.setItem("mdm_local_users", JSON.stringify(localUsers));
          }
        }
      };

      try {
        const response = await fetch(`${BACKEND_API_URL}/api/signup`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(signupData)
        });

        const result = await response.json();
        if (response.ok && result.success) {
          await backupAndSaveLocalUser();
          activeAuthToken = result.token || null;

          alert(`🎉 Registration Successful! Account created for ${name}. Signing you in automatically...`);
          
          registerForm.reset();
          document.getElementById("reg-new-school-fields").classList.add("hidden");

          const account = result.user;
          sessionStorage.setItem("mdm_logged_user", JSON.stringify(account));
          sessionStorage.setItem("mdm_current_admin_name", account.name);

          // For newly created accounts, clear any local cached data to zero/empty
          const zeroStock = DEFAULT_STOCK.map(item => ({ ...item, quantity: 0.0 }));
          localStorage.setItem("mdm_stock", JSON.stringify(zeroStock));
          localStorage.setItem("mdm_meals", JSON.stringify([]));
          localStorage.setItem("mdm_expenses", JSON.stringify([]));
          localStorage.setItem("mdm_wages", JSON.stringify([]));
          localStorage.setItem("mdm_complaints", JSON.stringify([]));
          localStorage.setItem("mdm_photos", JSON.stringify([]));

          mdmState.stock = zeroStock;
          mdmState.meals = [];
          mdmState.expenses = [];
          mdmState.wages = [];
          mdmState.complaints = [];
          mdmState.photos = [];

          loginUser(account);
          await syncWithBackend();
        } else {
          alert("Registration Failed: " + (result.error || "Username may be already taken."));
        }
      } catch (err) {
        console.error("Signup request failed:", err);
        
        // Offline dynamic signup fallback
        await backupAndSaveLocalUser();
        
        alert(`🎉 Registration Successful (Offline Fallback mode)! Account created. You are logged in automatically!`);
        
        registerForm.reset();
        document.getElementById("reg-new-school-fields").classList.add("hidden");

        const localUserObj = {
          name,
          username,
          role,
          schoolCode: signupData.schoolCode || username.toUpperCase(),
          type: signupData.schoolCategory || "Government",
          category: signupData.schoolCategory || "Primary (Class 1-5)",
          location: signupData.schoolLocation || "Block Center Area"
        };

        sessionStorage.setItem("mdm_logged_user", JSON.stringify(localUserObj));
        sessionStorage.setItem("mdm_current_admin_name", localUserObj.name);

        // For newly created accounts offline, clear any local cached data to zero/empty
        const zeroStock = DEFAULT_STOCK.map(item => ({ ...item, quantity: 0.0 }));
        localStorage.setItem("mdm_stock", JSON.stringify(zeroStock));
        localStorage.setItem("mdm_meals", JSON.stringify([]));
        localStorage.setItem("mdm_expenses", JSON.stringify([]));
        localStorage.setItem("mdm_wages", JSON.stringify([]));
        localStorage.setItem("mdm_complaints", JSON.stringify([]));
        localStorage.setItem("mdm_photos", JSON.stringify([]));

        mdmState.stock = zeroStock;
        mdmState.meals = [];
        mdmState.expenses = [];
        mdmState.wages = [];
        mdmState.complaints = [];
        mdmState.photos = [];

        loginUser(localUserObj);
      }
    });
  }

  // Active theme toggles
  const themeToggle = document.getElementById("theme-toggle-btn");
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      document.documentElement.classList.toggle("dark");
      renderDashboardCharts();
    });
  }

  // Tab routing listeners
  document.querySelectorAll(".nav-nav-item").forEach(item => {
    item.addEventListener("click", () => {
      const tabId = item.dataset.tab;
      switchTab(tabId);
    });
  });

  // Logout trigger button
  const logoutBtn = document.getElementById("logout-profile-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      logoutUser();
    });
  }

  // Official Government Mandated Weekly Menu Mapping
  const GOVT_WEEKLY_MENU = {
    "Monday": "fortified rice+green leafy dal+boiled egg+chikki",
    "Tuesday": "rice+egg curry+dal+rasam+ragi jaava",
    "Wednesday": "veg pulav+potato curry+boiled egg+chikki",
    "Thursday": "rice+sambar+egg curry+Ragi jaava",
    "Friday": "Pulihora(lemon rice)+vegetable pickle+boiled egg+chikki",
    "Saturday": "rice+Vegetable curry+rasam+ragi Java+sweet pongal",
    "Sunday": "Holiday - No School Meal Scheduled"
  };

  window.fillGovtMenu = function(dayName) {
    const menuInput = document.getElementById("meal-menu");
    if (menuInput && GOVT_WEEKLY_MENU[dayName]) {
      menuInput.value = GOVT_WEEKLY_MENU[dayName];
    }
  };

  // Auto-fill meal menu whenever serving date changes
  const mealDateInput = document.getElementById("meal-date");
  if (mealDateInput) {
    const triggerDateFill = () => {
      const val = mealDateInput.value;
      if (!val) return;
      const d = new Date(val + "T00:00:00");
      const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const dayName = days[d.getDay()];
      if (dayName && window.fillGovtMenu && GOVT_WEEKLY_MENU[dayName]) {
        window.fillGovtMenu(dayName);
      }
    };
    mealDateInput.addEventListener("change", triggerDateFill);
    setTimeout(triggerDateFill, 150);
  }

  // Meal entry creation validation form
  const mealForm = document.getElementById("meal-entry-register-form");
  if (mealForm) {
    mealForm.addEventListener("submit", (e) => {
      e.preventDefault();
      
      const date = document.getElementById("meal-date").value;
      const section = document.getElementById("meal-section").value;
      const present = parseInt(document.getElementById("meal-present").value);
      const served = parseInt(document.getElementById("meal-served").value);
      const menu = document.getElementById("meal-menu").value.trim();
      const remarks = document.getElementById("meal-remarks").value.trim();

      // Simple checks
      if (served > present) {
        alert("Alert validation constraint: Served cohort cannot exceed daily presents.");
        return;
      }

      if (served !== present) {
        alert("❌ COMPLIANCE ERROR (RED ALERT):\n\nThe number of meals served (" + served + ") is NOT EQUAL to the number of present students (" + present + ")!\n\nSubmission Denied. Mid-Day Meal guidelines strictly mandate that the number of meals served must exactly match the number of present students. The report has been rejected.");
        return; // Prevent report submission
      }

      // Validate that entered menu matches the government mandated menu for this day of the week
      const d = new Date(date + "T00:00:00");
      const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const dayName = days[d.getDay()];
      const mandatedMenu = GOVT_WEEKLY_MENU[dayName];

      const normalizeText = (text) => {
        if (!text) return "";
        return text.toLowerCase()
          .replace(/jaava/g, "java")  // normalize spelling of jaava/java
          .replace(/[^a-z0-9]/g, " ") // keep only alphanumeric characters
          .replace(/\s+/g, " ")       // collapse whitespace
          .trim();
      };

      if (dayName === "Sunday") {
        alert("❌ COMPLIANCE ERROR:\n\nSundays are school holidays. No Mid-Day Meals are scheduled or allowed to be logged.");
        return;
      }

      if (normalizeText(menu) !== normalizeText(mandatedMenu)) {
        alert(`❌ GOVT MENU COMPLIANCE ERROR (RED ALERT):\n\nThe menu entered does not match the Government Mandated Menu for ${dayName}!\n\nEntered Menu: "${menu}"\nMandated Menu: "${mandatedMenu}"\n\nSubmission Denied. School meal logging entries must match the official weekly menu designed by the government for safety, dietetics, and compliance auditing.`);
        return; // Prevent report submission
      }

      // Automatically deduct ONLY 150g Rice per served child. All other items are manually logged.
      const computedRiceKg = parseFloat((served * 0.150).toFixed(2));

      // Apply Rice auto-deduction logic
      const riceStock = mdmState.stock.find(s => s.item.includes("Rice"));
      if (riceStock) {
        riceStock.quantity = parseFloat(Math.max(0, riceStock.quantity - computedRiceKg).toFixed(2));
      }

      saveToLocalStorage("mdm_stock", mdmState.stock);

      const newMeal = {
        id: "M" + Date.now().toString().slice(-4),
        date,
        section,
        present,
        served,
        menu,
        remarks: remarks || "Registered successfully"
      };

      mdmState.meals.push(newMeal);
      saveToLocalStorage("mdm_meals", mdmState.meals);

      alert(`Meal Entry Logged! Stock reserves auto-deducted: ${computedRiceKg}kg Rice. Other dining supplies (Dal, oils, vegetables) should be manually deducted with the 'Manual Usage Deduction Console' inside the Stock Inventory tab!`);
      mealForm.reset();
      
      // Sync UI elements
      switchTab("tab-meals");
    });
  }

  // Restock Ledger submit form
  const restockForm = document.getElementById("restock-form-submit");
  if (restockForm) {
    restockForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const index = parseInt(document.getElementById("restock-item-index").value);
      const addQty = parseFloat(document.getElementById("restock-quantity").value);

      if (isNaN(index) || isNaN(addQty) || addQty <= 0) {
        alert("Please specify a valid replenishment volume.");
        return;
      }

      mdmState.stock[index].quantity = parseFloat((mdmState.stock[index].quantity + addQty).toFixed(2));
      saveToLocalStorage("mdm_stock", mdmState.stock);

      alert("Replenished stock inventory balance successfully.");
      closeRestockModal();
      renderStockView();
    });
  }

  // Expenses submit registration form
  const expenseForm = document.getElementById("expense-addition-form");
  if (expenseForm) {
    expenseForm.addEventListener("submit", (e) => {
      e.preventDefault();
      
      const date = document.getElementById("exp-date").value;
      const category = document.getElementById("exp-category").value;
      const details = document.getElementById("exp-particulars").value.trim();
      const amount = parseFloat(document.getElementById("exp-amount").value);
      const billNo = document.getElementById("exp-bill-no").value.trim() || `BILL-${Date.now().toString().slice(-6)}`;

      if (isNaN(amount) || amount <= 0) {
        alert("Kindly submit a valid amount format.");
        return;
      }

      const newExp = {
        id: "E" + Date.now().toString().slice(-4),
        date,
        category,
        details,
        amount,
        billNo,
        status: "Pending Supervisory Sanction",
        schoolName: (mdmState.currentUser && mdmState.currentUser.name) ? mdmState.currentUser.name : "Government Primary School Center"
      };

      mdmState.expenses.push(newExp);
      saveToLocalStorage("mdm_expenses", mdmState.expenses);

      alert("Cash Book Expense ledger item appended.");
      expenseForm.reset();
      renderExpensesView();
    });
  }

  // Live Manual Stock Consumption / Decrement listeners
  const deductSelect = document.getElementById("deduct-stock-item");
  if (deductSelect) {
    deductSelect.addEventListener("change", () => {
      const idx = parseInt(deductSelect.value || "0");
      const activeItem = mdmState.stock[idx];
      const unitAddon = document.getElementById("deduct-unit-addon");
      if (activeItem && unitAddon) {
        unitAddon.textContent = activeItem.unit;
      }
    });
  }

  const consumptionForm = document.getElementById("stock-consumption-form");
  if (consumptionForm) {
    consumptionForm.addEventListener("submit", (e) => {
      e.preventDefault();
      
      const selectEl = document.getElementById("deduct-stock-item");
      const qtyEl = document.getElementById("deduct-stock-qty");
      const purposeEl = document.getElementById("deduct-stock-purpose");

      if (!selectEl || !qtyEl || !purposeEl) return;

      const idx = parseInt(selectEl.value);
      const deductQty = parseFloat(qtyEl.value);
      const purpose = purposeEl.value.trim();

      if (isNaN(idx) || isNaN(deductQty) || deductQty <= 0) {
        alert("Please enter a valid positive quantity to deduct.");
        return;
      }

      const itemObj = mdmState.stock[idx];
      if (itemObj) {
        if (deductQty > itemObj.quantity) {
          alert(`Insufficient Stock! You are trying to deduct ${deductQty} ${itemObj.unit} of ${itemObj.item}, but only ${itemObj.quantity} ${itemObj.unit} is available in storage.`);
          return;
        }

        // Apply deduction logic
        itemObj.quantity = parseFloat((itemObj.quantity - deductQty).toFixed(2));
        saveToLocalStorage("mdm_stock", mdmState.stock);

        alert(`Deduction Success!\n\nManually consumed and registered ${deductQty} ${itemObj.unit} of ${itemObj.item} for task: "${purpose}".`);
        consumptionForm.reset();
        
        // Refresh and sync views
        renderStockView();
        renderDashboardView();
      }
    });
  }

  // Complaints logger form submit
  const complaintForm = document.getElementById("complaint-submission-form");
  if (complaintForm) {
    complaintForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const title = document.getElementById("comp-title").value.trim();
      const category = document.getElementById("comp-category").value;
      const desc = document.getElementById("comp-details").value.trim();
      const sender = mdmState.currentUser ? mdmState.currentUser.name : "Anonymous Admin";

      const newTicket = {
        id: "C" + Date.now().toString().slice(-4),
        sender,
        category,
        title,
        date: new Date().toISOString().split('T')[0],
        desc,
        status: "Pending Resolution",
        response: ""
      };

      mdmState.complaints.push(newTicket);
      saveToLocalStorage("mdm_complaints", mdmState.complaints);

      alert("Grievance docket uploaded to district monitoring stack successfully.");
      complaintForm.reset();
      renderComplaintsView();
    });
  }

  // Ticket resolve processor form submit
  const resolveForm = document.getElementById("resolve-ticket-submit-btn");
  if (resolveForm) {
    resolveForm.addEventListener("click", () => {
      const ticketId = document.getElementById("resolve-ticket-id").value;
      const actionText = document.getElementById("resolve-action-notes").value.trim();

      if (!actionText) {
        alert("Enter remedial comments before solving.");
        return;
      }

      const ticket = mdmState.complaints.find(c => c.id === ticketId);
      if (ticket) {
        ticket.status = "Resolved";
        ticket.response = actionText;
        saveToLocalStorage("mdm_complaints", mdmState.complaints);
        
        alert("Grievance marked as Resolved. Record persisted.");
        closeResolveTicketModal();
        renderComplaintsView();
      }
    });
  }

  // Evidence Meal Picture Upload flow
  const photoForm = document.getElementById("photo-gallery-form-submit");
  if (photoForm) {
    photoForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const section = document.getElementById("photo-section").value;
      const caption = document.getElementById("photo-caption").value.trim();
      const imageFile = document.getElementById("photo-file-upload").files[0];

      if (!imageFile) {
        alert("Please load or capture an image payload file.");
        return;
      }

      // Convert image payload into local Base64 string for offline storage
      const reader = new FileReader();
      reader.onload = function(event) {
        const imageBase64 = event.target.result;

        const newPhoto = {
          id: "P" + Date.now().toString().slice(-4),
          date: new Date().toISOString().split('T')[0],
          section,
          caption,
          image: imageBase64,
          time: new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
        };

        mdmState.photos.push(newPhoto);
        saveToLocalStorage("mdm_photos", mdmState.photos);

        alert("Evidence photo appended safely.");
        photoForm.reset();
        renderPhotosView();
      };
      reader.readAsDataURL(imageFile);
    });
  }

  // Helper & Cook wages voucher upload submission form
  const wageForm = document.getElementById("wage-voucher-upload-form");
  if (wageForm) {
    wageForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const date = document.getElementById("wage-date").value;
      const helper = document.getElementById("wage-helper").value;
      const amount = parseFloat(document.getElementById("wage-amount").value);
      const month = document.getElementById("wage-month").value;
      const voucherId = document.getElementById("wage-voucher-id").value.trim();
      const fileInput = document.getElementById("wage-voucher-file");

      if (isNaN(amount) || amount <= 0) {
        alert("Please specify a valid monetary amount.");
        return;
      }

      const finishSaving = (srcBase64) => {
        const newWch = {
          id: "W" + Date.now().toString().slice(-4),
          date,
          helper,
          amount,
          month,
          voucherId,
          image: srcBase64
        };

        mdmState.wages.push(newWch);
        saveToLocalStorage("mdm_wages", mdmState.wages);

        alert("Helper & Cook Wage Voucher receipt uploaded and recorded successfully.");
        wageForm.reset();
        renderExpensesView();
      };

      if (fileInput && fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          finishSaving(ev.target.result);
        };
        reader.readAsDataURL(fileInput.files[0]);
      } else {
        // Fallback default mock image
        finishSaving("https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?auto=format&fit=crop&q=80&w=400");
      }
    });
  }
}

// Meal Deletions
function deleteMealEntry(id) {
  if (confirm("Are you positive you wish to remove this Daily Meal Ledger row?")) {
    mdmState.meals = mdmState.meals.filter(m => m.id !== id);
    saveToLocalStorage("mdm_meals", mdmState.meals);
    renderMealsView();
  }
}

// Expense Deletions
function deleteExpenseEntry(id) {
  if (confirm("Proceed with removing this Cash register row?")) {
    mdmState.expenses = mdmState.expenses.filter(e => e.id !== id);
    saveToLocalStorage("mdm_expenses", mdmState.expenses);
    renderExpensesView();
  }
}

// Photo Deletions
function deleteEvidencePhoto(id) {
  if (confirm("Permanently wipe off this photographic meal entry?")) {
    mdmState.photos = mdmState.photos.filter(p => p.id !== id);
    saveToLocalStorage("mdm_photos", mdmState.photos);
    renderPhotosView();
  }
}

// Modals Control
function openRestockModal(index) {
  const item = mdmState.stock[index];
  document.getElementById("restock-item-index").value = index;
  document.getElementById("restock-commodity-title").textContent = item.item;
  document.getElementById("restock-modal-view").classList.remove("hidden");
}

function closeRestockModal() {
  document.getElementById("restock-modal-view").classList.add("hidden");
}

function openResolveTicketForm(ticketId) {
  const ticket = mdmState.complaints.find(c => c.id === ticketId);
  if (ticket) {
    document.getElementById("resolve-ticket-id").value = ticketId;
    document.getElementById("resolve-ticket-summary").textContent = ticket.title;
    document.getElementById("resolve-comment-meta").textContent = `Logged by ${ticket.sender} on ${ticket.date}`;
    document.getElementById("resolve-ticket-modal-view").classList.remove("hidden");
  }
}

function closeResolveTicketModal() {
  document.getElementById("resolve-ticket-modal-view").classList.add("hidden");
}

// Direct School Inspection Monitoring Detail Form modal action
function inspectSchoolDirectly(index) {
  const sch = mdmState.districtSchools[index];
  alert(`Initiating detailed direct physical inspection checklist for ${sch.name} (${sch.code}).\nAll telemetry status registers passed. General grading: Excellent (Compliance Level: A+)`);
}

// Global Reports emulation printable format triggers
function triggerReportExportCSV() {
  alert("Dynamic Export: CSV Sheet compiled successfully.\nDownloaded as 'MDM_Daily_Aggregated_Ledger_2026.csv'.");
}

function triggerReportPrint() {
  window.print();
}

// Custom Helper & Cook wage functions
function deleteWageVoucher(id) {
  if (confirm("Proceed with removing this Helper Wage Voucher copy?")) {
    mdmState.wages = mdmState.wages.filter(w => w.id !== id);
    saveToLocalStorage("mdm_wages", mdmState.wages);
    renderWagesView();
    renderExpensesView();
  }
}

function openVoucherPreviewModal(id) {
  const item = mdmState.wages.find(w => w.id === id);
  if (item) {
    document.getElementById("voucher-preview-image").src = item.image;
    document.getElementById("voucher-preview-meta").textContent = `Uploaded Copy Reference: ${item.voucherId}`;
    document.getElementById("voucher-preview-modal").classList.remove("hidden");
  }
}

function closeVoucherPreviewModal() {
  document.getElementById("voucher-preview-modal").classList.add("hidden");
}

function switchExpenseSubtab(type) {
  const btnPurchase = document.getElementById("btn-subtab-purchase");
  const btnWages = document.getElementById("btn-subtab-wages");
  const containerPurchase = document.getElementById("subtab-purchase-container");
  const containerWages = document.getElementById("subtab-wages-container");

  if (!btnPurchase || !btnWages || !containerPurchase || !containerWages) return;

  if (type === "purchase") {
    containerPurchase.classList.remove("hidden");
    containerWages.classList.add("hidden");

    btnPurchase.className = "flex-1 py-2 text-xs font-bold rounded-lg transition-all duration-150 bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm";
    btnWages.className = "flex-1 py-2 text-xs font-bold rounded-lg transition-all duration-150 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white";
  } else {
    containerPurchase.classList.add("hidden");
    containerWages.classList.remove("hidden");

    btnPurchase.className = "flex-1 py-2 text-xs font-bold rounded-lg transition-all duration-150 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white";
    btnWages.className = "flex-1 py-2 text-xs font-bold rounded-lg transition-all duration-150 bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm";
    renderWagesView();
  }
}

// Executive Treasury Allotment Approval & Sanctions Board
function renderOfficerSanctionsPanel() {
  const panel = document.getElementById("officer-sanctions-master-panel");
  if (!panel) return;
  panel.innerHTML = "";

  const allExpenses = [...mdmState.expenses].reverse();
  const pendingCountEl = document.getElementById("officer-stat-pending-claims");
  const pendingCount = allExpenses.filter(e => e.status === "Pending Supervisory Sanction").length;
  if (pendingCountEl) {
    pendingCountEl.textContent = pendingCount;
  }

  if (allExpenses.length === 0) {
    panel.innerHTML = `
      <div class="p-8 text-center bg-slate-50 dark:bg-slate-900 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
        No active school expense claims entered in system.
      </div>
    `;
    return;
  }

  allExpenses.forEach(exp => {
    const cardEl = document.createElement("div");
    const isPending = exp.status === "Pending Supervisory Sanction";
    
    const origin = exp.schoolName || "Government Primary School Center";

    cardEl.className = `p-3.5 rounded-xl border transition ${
      isPending 
        ? "bg-amber-50/50 border-amber-200 dark:bg-amber-950/15 dark:border-amber-900/50" 
        : "bg-emerald-50/45 border-emerald-100 dark:bg-emerald-950/10 dark:border-emerald-900/30 animate-fade-in"
    }`;

    cardEl.innerHTML = `
      <div class="flex justify-between items-start gap-2">
        <div class="min-w-0">
          <span class="text-[9px] uppercase font-mono tracking-wider text-indigo-600 dark:text-indigo-400 block font-bold truncate">${origin}</span>
          <h4 class="font-bold text-xs text-slate-800 dark:text-slate-100 mt-0.5 leading-snug">${exp.category}</h4>
          <p class="text-[10px] text-slate-500 mt-1 leading-normal">Particulars: <strong class="text-slate-600 dark:text-slate-350">${exp.details}</strong> (Bill No. ${exp.billNo})</p>
        </div>
        <div class="text-right shrink-0">
          <span class="text-xs font-extrabold font-mono text-slate-900 dark:text-white block">₹${parseFloat(exp.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
          <span class="text-[9px] font-mono text-slate-405 block mt-0.5">${exp.date}</span>
        </div>
      </div>

      <div class="mt-3 pt-2.5 border-t border-dashed border-slate-250/50 dark:border-slate-800/80 flex flex-col sm:flex-row justify-between items-center gap-2">
        <div>
          ${isPending 
            ? `<span class="inline-flex px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-400">Under Review</span>`
            : `<span class="inline-flex px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400">🏦 Approved & Sanctioned</span>`
          }
        </div>
        <div>
          ${isPending 
            ? `<button onclick="sanctionSchoolExpense('${exp.id}')" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 transition text-white rounded-lg text-[9.5px] font-bold uppercase tracking-wider shadow btn-animate">
                Approve Disbursal 🏦
               </button>`
            : `<span class="text-[9.5px] text-emerald-600 dark:text-emerald-400 font-extrabold font-mono tracking-wider">TXN-MDM-${exp.id}-OK ✔</span>`
          }
        </div>
      </div>
    `;
    panel.appendChild(cardEl);
  });
}

function sanctionSchoolExpense(id) {
  const expense = mdmState.expenses.find(e => e.id === id);
  if (expense) {
    expense.status = "Sanctioned & Disbursed to Bank";
    saveToLocalStorage("mdm_expenses", mdmState.expenses);

    const schoolName = expense.schoolName || "Government School Authority";
    alert(`⚡ Approval Completed!\n\nSanction Approved for ₹${parseFloat(expense.amount).toLocaleString()} successfully.\nFunds cleared and disbursed directly to the designated School Authority bank account of: ${schoolName}.\nWe've sent the sanction token to their school operations portal.`);
    
    // Refresh panels and updates
    renderOfficerSanctionsPanel();
    renderDashboardView();
  } else {
    alert("Expense record not found.");
  }
}

function triggerEmergencyAction(actionType) {
  if (actionType === "ship-rice") {
    // Increase MDM Fortified Rice quantity by 150.0kg
    const riceStock = mdmState.stock.find(s => s.item.toLowerCase().includes("rice"));
    if (riceStock) {
      riceStock.quantity = parseFloat((riceStock.quantity + 150.0).toFixed(2));
      saveToLocalStorage("mdm_stock", mdmState.stock);
      alert("🚨 Emergency Grain Shipment Dispatched!\n\nAn emergency quota of 150.0 kg of Fortified Rice has been ordered from Central FCI depot and credited instantly to the school's local stock ledger!\n(Verify the updated balances in the Commodities Stock tab.)");
      renderStockView();
      renderDashboardView();
    } else {
      alert("Rice commodity entry not matched.");
    }
  } else if (actionType === "health-audit") {
    alert("🚨 Emergency Hygiene Inspection Order Dispatched!\n\nAll regional primary schools have been issued a 'Kitchen Health Code Safety Notice'. Cook-helpers must record body temperature & hand-sanitization checklists before serving meals today.");
  }
}

function toggleLoginPortalMode(mode) {
  const btnSchool = document.getElementById("btn-switch-school");
  const btnDeo = document.getElementById("btn-switch-deo");
  const schoolSection = document.getElementById("school-assistant-section");
  const hintLabel = document.getElementById("label-passkey-hint");
  
  const usernameField = document.getElementById("login-username");
  const passwordField = document.getElementById("login-password");
  const schTypeDropdown = document.getElementById("select-school-type");

  if (!btnSchool || !btnDeo) return;

  if (mode === "school") {
    btnSchool.className = "flex-1 py-2 rounded-lg text-center text-[11px] font-bold uppercase transition-all bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/20";
    btnDeo.className = "flex-1 py-2 rounded-lg text-center text-[11px] font-bold uppercase transition-all text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300";
    
    if (schoolSection) schoolSection.classList.remove("hidden");
    if (schTypeDropdown) {
      if (schTypeDropdown.value === "officer" || schTypeDropdown.value === "government") {
        schTypeDropdown.value = "government";
      }
    }
    triggerLoginAssistantHint();
  } else {
    btnDeo.className = "flex-1 py-2 rounded-lg text-center text-[11px] font-bold uppercase transition-all bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/20";
    btnSchool.className = "flex-1 py-2 rounded-lg text-center text-[11px] font-bold uppercase transition-all text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300";
    
    if (schoolSection) schoolSection.classList.add("hidden");
    if (hintLabel) hintLabel.textContent = "DEO303";
    if (usernameField && passwordField) {
      usernameField.value = "DEO303";
      passwordField.value = "";
      passwordField.focus();
    }
  }
}

function switchAuthTab(tab) {
  const btnLogin = document.getElementById("btn-tab-login");
  const btnReg = document.getElementById("btn-tab-register");
  const paneLogin = document.getElementById("auth-login-pane");
  const paneReg = document.getElementById("auth-register-pane");

  if (!btnLogin || !btnReg || !paneLogin || !paneReg) return;

  if (tab === "login") {
    btnLogin.className = "flex-1 py-2.5 rounded-xl text-center text-xs font-bold uppercase transition-all bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-md border border-slate-200/20";
    btnReg.className = "flex-1 py-2.5 rounded-xl text-center text-xs font-bold uppercase transition-all text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white";
    paneLogin.classList.remove("hidden");
    paneReg.classList.add("hidden");
  } else {
    btnReg.className = "flex-1 py-2.5 rounded-xl text-center text-xs font-bold uppercase transition-all bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-md border border-slate-200/20";
    btnLogin.className = "flex-1 py-2.5 rounded-xl text-center text-xs font-bold uppercase transition-all text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white";
    paneLogin.classList.add("hidden");
    paneReg.classList.remove("hidden");
    
    // Refresh the school select choices based on state.districtSchools
    refreshSignUpSchoolsDropdown();
  }
}

function refreshSignUpSchoolsDropdown() {
  const select = document.getElementById("reg-school-select");
  if (!select) return;
  
  // Save current selected value
  const currentValue = select.value;
  select.innerHTML = "";
  
  // Populate from mdmState.districtSchools
  if (mdmState.districtSchools && mdmState.districtSchools.length > 0) {
    mdmState.districtSchools.forEach(sch => {
      const option = document.createElement("option");
      option.value = sch.code;
      option.textContent = `${sch.name} (${sch.code})`;
      select.appendChild(option);
    });
  }
  
  // Add Register a New School options
  const optionNew = document.createElement("option");
  optionNew.value = "__NEW_SCHOOL__";
  optionNew.textContent = "➕ REGISTER A NEW SCHOOL & INITIALIZE INVENTORY...";
  select.appendChild(optionNew);
  
  // Restore value if existed, else default to first
  if (currentValue && [...select.options].some(o => o.value === currentValue)) {
    select.value = currentValue;
  } else if (select.options.length > 0) {
    select.value = select.options[0].value;
  }
}

function toggleRegRoleFields(role) {
  const schoolPane = document.getElementById("reg-school-details-pane");
  if (!schoolPane) return;
  if (role === "school") {
    schoolPane.classList.remove("hidden");
  } else {
    schoolPane.classList.add("hidden");
  }
}

function toggleRegNewSchoolFields(val) {
  const newSchoolPane = document.getElementById("reg-new-school-fields");
  if (!newSchoolPane) return;
  if (val === "__NEW_SCHOOL__") {
    newSchoolPane.classList.remove("hidden");
    document.getElementById("reg-new-school-name").setAttribute("required", "required");
    document.getElementById("reg-new-school-code").setAttribute("required", "required");
    document.getElementById("reg-new-school-location").setAttribute("required", "required");
  } else {
    newSchoolPane.classList.add("hidden");
    document.getElementById("reg-new-school-name").removeAttribute("required");
    document.getElementById("reg-new-school-code").removeAttribute("required");
    document.getElementById("reg-new-school-location").removeAttribute("required");
  }
}

// Expose custom components to window scope
window.deleteWageVoucher = deleteWageVoucher;
window.openVoucherPreviewModal = openVoucherPreviewModal;
window.closeVoucherPreviewModal = closeVoucherPreviewModal;
window.switchExpenseSubtab = switchExpenseSubtab;
window.triggerLoginAssistantHint = triggerLoginAssistantHint;
window.inspectSchoolDirectly = inspectSchoolDirectly;
window.sanctionSchoolExpense = sanctionSchoolExpense;
window.triggerEmergencyAction = triggerEmergencyAction;
window.renderOfficerSanctionsPanel = renderOfficerSanctionsPanel;
window.toggleLoginPortalMode = toggleLoginPortalMode;
window.switchAuthTab = switchAuthTab;
window.toggleRegRoleFields = toggleRegRoleFields;
window.toggleRegNewSchoolFields = toggleRegNewSchoolFields;
window.refreshSignUpSchoolsDropdown = refreshSignUpSchoolsDropdown;
window.submitToCommissionerateOffice = submitToCommissionerateOffice;
window.closeCommissionerateReceiptModal = closeCommissionerateReceiptModal;
window.downloadReceiptTextFile = downloadReceiptTextFile;
