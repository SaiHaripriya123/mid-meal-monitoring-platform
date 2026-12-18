import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash, salt };
}

function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  if (!password || !storedHash || !storedSalt) return false;
  const derived = crypto.scryptSync(password, storedSalt, 64);
  const storedBuf = Buffer.from(storedHash, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function createSessionToken(user: any): string {
  const payload = {
    username: user.username,
    role: user.role,
    schoolCode: user.schoolCode || "",
    exp: Date.now() + TOKEN_TTL_MS
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", SESSION_SECRET).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string): { username: string; role: string; schoolCode?: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encodedPayload, signature] = parts;
    const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(encodedPayload).digest("base64url");
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf-8"));
    if (!payload || !payload.username || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function sanitizeOperationalPayload(db: any) {
  return {
    meals: db.meals || [],
    stock: db.stock || [],
    expenses: db.expenses || [],
    wages: db.wages || [],
    complaints: db.complaints || [],
    uploadedPhotos: db.uploadedPhotos || [],
    districtSchools: db.districtSchools || []
  };
}

// PRE-SEEDED CORE DATASETS (No hardcoded passwords in source code; set DEMO_PASSWORD in .env for local demo logins)
const INITIAL_USERS = [
  { username: "GOV15", isDemoSeed: true, name: "Government School - Primary (1-5)", role: "school", schoolCode: "GOV-PRI-201", type: "Government", category: "Primary (Class 1-5)", location: "Rural Block-A Area" },
  { username: "GOV68", isDemoSeed: true, name: "Government School - Upper Primary (6-8)", role: "school", schoolCode: "GOV-UPR-202", type: "Government", category: "Upper Primary (Class 6-8)", location: "Rural Block-C Complex" },
  { username: "GOV610", isDemoSeed: true, name: "Government School - High School (6-10)", role: "school", schoolCode: "GOV-HGH-203", type: "Government", category: "High School (Class 6-10)", location: "Subdivision Town Center" },
  { username: "ZP15", isDemoSeed: true, name: "Zilla Parishad School - Primary (1-5)", role: "school", schoolCode: "ZP-PRI-301", type: "Zilla Parishad", category: "Primary (Class 1-5)", location: "ZP District Ward 4" },
  { username: "ZP68", isDemoSeed: true, name: "Zilla Parishad School - Upper Primary (6-8)", role: "school", schoolCode: "ZP-UPR-302", type: "Zilla Parishad", category: "Upper Primary (Class 6-8)", location: "ZP Mandal Area" },
  { username: "ZP610", isDemoSeed: true, name: "Zilla Parishad School - High School (6-10)", role: "school", schoolCode: "ZP-HGH-303", type: "Zilla Parishad", category: "High School (Class 6-10)", location: "ZP Headquarter Sector" },
  { username: "MUN15", isDemoSeed: true, name: "Municipal School - Primary (1-5)", role: "school", schoolCode: "MUN-PRI-401", type: "Municipal", category: "Primary (Class 1-5)", location: "Metro Ward 12 Hub" },
  { username: "MUN68", isDemoSeed: true, name: "Municipal School - Upper Primary (6-8)", role: "school", schoolCode: "MUN-UPR-402", type: "Municipal", category: "Upper Primary (Class 6-8)", location: "Metro West Extension" },
  { username: "MUN610", isDemoSeed: true, name: "Municipal School - High School (6-10)", role: "school", schoolCode: "MUN-HGH-403", type: "Municipal", category: "High School (Class 6-10)", location: "Metro Central Circle" },
  { username: "AID15", isDemoSeed: true, name: "Aided School - Primary (1-5)", role: "school", schoolCode: "AID-PRI-501", type: "Aided", category: "Primary (Class 1-5)", location: "Community Block 1" },
  { username: "AID68", isDemoSeed: true, name: "Aided School - Upper Primary (6-8)", role: "school", schoolCode: "AID-UPR-502", type: "Aided", category: "Upper Primary (Class 6-8)", location: "Community Block 7" },
  { username: "AID610", isDemoSeed: true, name: "Aided School - High School (6-10)", role: "school", schoolCode: "AID-HGH-503", type: "Aided", category: "High School (Class 6-10)", location: "Community Town Center" },
  { username: "DEO303", isDemoSeed: true, name: "District Education Officer (DEO)", role: "officer", district: "All Zones Division", designation: "Regional Inspection Officer" }
];

const INITIAL_MEALS = [
  { id: "M101", date: "2026-06-01", section: "Primary (Class 1-5)", present: 142, served: 140, menu: "Govt Rice + Dal Curry + Soya + Eggs", remarks: "Served hot. Compliance checks okayed by Cook-cum-helper.", schoolCode: "GOV-PRI-201" },
  { id: "M102", date: "2026-06-02", section: "Primary (Class 1-5)", present: 145, served: 145, menu: "Govt Rice + Green Veg Sambhar + Sweet Chikki", remarks: "Excellent hygiene practiced during meal prep.", schoolCode: "GOV-PRI-201" },
  { id: "M103", date: "2026-06-03", section: "Primary (Class 1-5)", present: 139, served: 138, menu: "Rice + Locally Procured Spices Veg Curry + Egg", remarks: "High satisfaction rate among children.", schoolCode: "GOV-PRI-201" },
  { id: "M104", date: "2026-06-04", section: "Primary (Class 1-5)", present: 148, served: 147, menu: "Rice + Tomato Onion Curry with Chikki booster", remarks: "Veg supply delivered on-time by helper local procurement.", schoolCode: "GOV-PRI-201" },
  { id: "M105", date: "2026-06-05", section: "Primary (Class 1-5)", present: 144, served: 144, menu: "Flavored Rice + local potato mix + egg", remarks: "Special Friday meal served cleanly.", schoolCode: "GOV-PRI-201" }
];

const INITIAL_STOCK = [
  { item: "MDM Fortified Rice", category: "Grains (Govt Supplied)", quantity: 450.0, unit: "kg", threshold: 120.0, pricePerUnit: 0.00, source: "Government Supplied (Free Allotment)", schoolCode: "GOV-PRI-201" },
  { item: "Sweet Jaggery Chikki", category: "Nutrition (Govt Supplied)", quantity: 180.0, unit: "kg", threshold: 50.0, pricePerUnit: 0.00, source: "Government Supplied (Free Allotment)", schoolCode: "GOV-PRI-201" },
  { item: "Protein Rich Eggs", category: "Nutrition (Govt Supplied)", quantity: 380, unit: "units", threshold: 100, pricePerUnit: 0.00, source: "Government Supplied (Free Allotment)", schoolCode: "GOV-PRI-201" },
  { item: "Refined Soyabean Oil", category: "Oils (Local Purchase)", quantity: 38.5, unit: "liters", threshold: 15.0, pricePerUnit: 125.00, source: "Purchased Locally by Committee Appointed Cooks/Helpers", schoolCode: "GOV-PRI-201" },
  { item: "Fresh Organic Vegetables", category: "Fresh Veg (Local Purchase)", quantity: 110.0, unit: "kg", threshold: 30.0, pricePerUnit: 25.00, source: "Purchased Locally by Committee Appointed Cooks/Helpers", schoolCode: "GOV-PRI-201" },
  { item: "Masalas & Ground Spices", category: "Spices (Local Purchase)", quantity: 22.0, unit: "kg", threshold: 10.0, pricePerUnit: 180.00, source: "Purchased Locally by Committee Appointed Cooks/Helpers", schoolCode: "GOV-PRI-201" }
];

const INITIAL_EXPENSES = [
  { id: "E101", date: "2026-06-01", category: "Vegetables Procurement (Local Helper Buy)", details: "Fresh local organic cabbage and tomatoes bought by Rani Bai", amount: 1650.00, billNo: "BILL-2026/089", status: "Pending Supervisory Sanction", schoolName: "Government School - Primary (1-5)", schoolCode: "GOV-PRI-201" },
  { id: "E102", date: "2026-06-02", category: "Refined Oil Purchase (Local Cook procurement)", details: "15 Liters Soya oil bucket procured by Sita Devi", amount: 1875.00, billNo: "BILL-2026/092", status: "Sanctioned & Disbursed to Bank", schoolName: "Government School - Primary (1-5)", schoolCode: "GOV-PRI-201" },
  { id: "E103", date: "2026-06-04", category: "Masalas & Condiments Procurement (Local helper buy)", details: "Mixed masalas, salt, and turmeric packets", amount: 480.00, billNo: "VCH-GROC-112", status: "Pending Supervisory Sanction", schoolName: "Zilla Parishad School - Upper Primary (6-8)", schoolCode: "ZP-UPR-302" }
];

const INITIAL_WAGES = [
  { id: "W101", date: "2026-05-31", helper: "Srimati Rani Bai", amount: 3000.00, month: "May 2026", voucherId: "VCH-COOK-501", image: "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?auto=format&fit=crop&q=80&w=400", schoolCode: "GOV-PRI-201" },
  { id: "W102", date: "2026-05-31", helper: "Srimati Sita Devi", amount: 2000.00, month: "May 2026", voucherId: "VCH-COOK-502", image: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&q=80&w=400", schoolCode: "GOV-PRI-201" }
];

const INITIAL_COMPLAINTS = [
  { id: "C101", sender: "Government School - GPS Main", category: "Stock Delay", title: "Delay in Fortified Rice delivery due to regional logistics", date: "2026-06-02", desc: "Government rice allotment stock was scheduled for early week, but running on buffer. Requested status.", status: "Pending Resolution", response: "", schoolCode: "GOV-PRI-201" },
  { id: "C102", sender: "Zilla Parishad Coordinator - ZP68", category: "Infrastructure Maintenance", title: "Water cooler repairs requested", date: "2026-06-03", desc: "Local kitchen helper submitted maintenance bill form for filter repairs.", status: "Resolved", response: "Supervisory fund clearance approved. Technician replaced candle.", schoolCode: "ZP-UPR-302" }
];

const INITIAL_PHOTOS = [
  { id: "P101", date: "2026-06-03", section: "Primary (Class 1-5)", caption: "Mid-Day Meal hot cooked serving loop in progress", image: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&q=80&w=400", time: "12:45 PM", schoolCode: "GOV-PRI-201" },
  { id: "P102", date: "2026-06-05", section: "Primary (Class 1-5)", caption: "Clean kitchen stoves and raw veggies checked by helpers", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&q=80&w=400", time: "11:30 AM", schoolCode: "GOV-PRI-201" }
];

const INITIAL_DISTRICT_SCHOOLS = [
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

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON payloads parser middleware
  app.use(express.json());

  app.set("trust proxy", 1);

  // Configure restricted CORS middleware for local development and configured APP_URL
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const allowedOrigins = [
      process.env.APP_URL,
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:5500",
      "http://127.0.0.1:5500"
    ].filter(Boolean);

    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, x-user-schoolcode, x-user-role");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });

  function setSessionCookie(req: express.Request, res: express.Response, token: string) {
    const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
    const parts = [
      `mdm_session=${encodeURIComponent(token)}`,
      "Path=/",
      "HttpOnly",
      `Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}`
    ];
    if (isHttps) {
      parts.push("Secure", "SameSite=None", "Partitioned");
    } else {
      parts.push("SameSite=Lax");
    }
    res.setHeader("Set-Cookie", parts.join("; "));
  }

  function clearSessionCookie(req: express.Request, res: express.Response) {
    const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
    const parts = [
      "mdm_session=",
      "Path=/",
      "HttpOnly",
      "Max-Age=0"
    ];
    if (isHttps) {
      parts.push("Secure", "SameSite=None", "Partitioned");
    } else {
      parts.push("SameSite=Lax");
    }
    res.setHeader("Set-Cookie", parts.join("; "));
  }

  // Intercept the root index requested by the browser immediately, completely bypassing Vite to render the preferred vanilla HTML design
  app.get("/", (req, res) => {
    res.sendFile(path.join(process.cwd(), "html-project", "index.html"));
  });
  app.get("/index.html", (req, res) => {
    res.sendFile(path.join(process.cwd(), "html-project", "index.html"));
  });

  // Dynamically serve the loved HTML static project directly at the root, restoring your preferred design
  app.use(express.static(path.join(process.cwd(), "html-project")));

  // Database location for extreme portability and VS Code local compatibility
  const DB_PATH = path.join(process.cwd(), "mdm-database.json");

  function readDatabase() {
    let forceMigrate = false;
    if (fs.existsSync(DB_PATH)) {
      try {
        const raw = fs.readFileSync(DB_PATH, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed) {
          // Check for older schema key structures to trigger auto-migration
          if (parsed.meals && parsed.meals.length > 0 && parsed.meals[0].hasOwnProperty("school_name")) {
            forceMigrate = true;
          } else if (parsed.stock && parsed.stock.length > 0 && parsed.stock[0].hasOwnProperty("item_name")) {
            forceMigrate = true;
          }
        }
      } catch (e) {
        forceMigrate = true;
      }
    }

    if (!fs.existsSync(DB_PATH) || forceMigrate) {
      const defaultData = {
        users: INITIAL_USERS,
        meals: INITIAL_MEALS,
        stock: INITIAL_STOCK,
        expenses: INITIAL_EXPENSES,
        wages: INITIAL_WAGES,
        complaints: INITIAL_COMPLAINTS,
        uploadedPhotos: INITIAL_PHOTOS,
        districtSchools: INITIAL_DISTRICT_SCHOOLS
      };
      fs.writeFileSync(DB_PATH, JSON.stringify(defaultData, null, 2));
      return defaultData;
    }

    try {
      const db = JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
      // Gracefully ensure helper wages and district schools tables exist on current database instance
      if (!Array.isArray(db.users) || db.users.length === 0) db.users = INITIAL_USERS;
      if (!db.wages) db.wages = INITIAL_WAGES;
      if (!db.districtSchools) db.districtSchools = INITIAL_DISTRICT_SCHOOLS;
      return db;
    } catch (err) {
      console.error("Failed to parse mdm-database.json, resetting to defaults", err);
      const defaultData = {
        users: INITIAL_USERS,
        meals: INITIAL_MEALS,
        stock: INITIAL_STOCK,
        expenses: INITIAL_EXPENSES,
        wages: INITIAL_WAGES,
        complaints: INITIAL_COMPLAINTS,
        uploadedPhotos: INITIAL_PHOTOS,
        districtSchools: INITIAL_DISTRICT_SCHOOLS
      };
      fs.writeFileSync(DB_PATH, JSON.stringify(defaultData, null, 2));
      return defaultData;
    }
  }

  function writeDatabase(data: any) {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  }

  // Initialize Cloud Database only if a non-placeholder Firebase config exists
  let dbInstance: any = null;
  let useCloudDatabase = false;

  try {
    const localConfigPath = path.join(process.cwd(), "firebase-applet-config.local.json");
    const defaultConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
    const configPath = fs.existsSync(localConfigPath) ? localConfigPath : defaultConfigPath;

    if (fs.existsSync(configPath)) {
      const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      const hasRealConfig =
        firebaseConfig?.projectId &&
        firebaseConfig?.apiKey &&
        !String(firebaseConfig.projectId).startsWith("YOUR_") &&
        !String(firebaseConfig.apiKey).startsWith("YOUR_");

      if (hasRealConfig) {
        const firebaseApp = initializeApp(firebaseConfig);
        dbInstance = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId || "(default)");
        useCloudDatabase = true;
        console.log("Firebase initialized with configured project:", firebaseConfig.projectId);
      } else {
        console.log("Firebase config uses placeholders; running with local JSON storage (mdm-database.json).");
      }
    }
  } catch (e: any) {
    console.error("Failed to initialize Firebase:", e.message);
  }

  async function readDatabaseCloud() {
    const localData = readDatabase();
    if (!useCloudDatabase || !dbInstance) {
      return localData;
    }
    try {
      const docRef = doc(dbInstance, "mdm_cloud", "database");
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const cloudData = docSnap.data()?.data;
        if (cloudData && typeof cloudData === "object") {
          // Sync with local cache
          writeDatabase(cloudData);
          return cloudData;
        }
      } else {
        console.log("No cloud mdm_cloud/database document. Seeding with local copy...");
        await setDoc(docRef, { data: localData });
      }
    } catch (err: any) {
      console.error("⚠️ Firebase readDatabaseCloud failed:", err.message);
    }
    return localData;
  }

  async function writeDatabaseCloud(data: any) {
    writeDatabase(data);
    if (!useCloudDatabase || !dbInstance) {
      return;
    }
    try {
      const docRef = doc(dbInstance, "mdm_cloud", "database");
      await setDoc(docRef, { data });
      console.log("🔥 Synchronized updated database to Firestore Cloud successfully!");
    } catch (err: any) {
      console.error("⚠️ Firebase writeDatabaseCloud failed:", err.message);
    }
  }



  // 1. SIGNUP API endpoint
  app.post("/api/signup", async (req, res) => {
    try {
      const {
        name,
        username,
        password,
        role,
        schoolCode,
        schoolName,
        schoolLocation,
        schoolCategory
      } = req.body;

      if (!username || !password || !name || !role) {
        return res.status(400).json({ success: false, error: "Missing required fields." });
      }

      const db = await readDatabaseCloud();

      // Check if username already exists case-insensitively
      const exists = db.users.some((u: any) => u.username.toLowerCase() === username.toLowerCase());
      if (exists) {
        return res.status(400).json({ success: false, error: "Username is already taken." });
      }

      const { hash, salt } = hashPassword(password.trim());
      const newUser: any = {
        name,
        username: username.trim().toLowerCase(),
        passwordHash: hash,
        passwordSalt: salt,
        role
      };

      if (role === "school") {
        if (!schoolCode) {
          return res.status(400).json({ success: false, error: "School registration info missing." });
        }
        newUser.schoolCode = schoolCode;
        newUser.type = schoolCategory || "Government";
        newUser.category = schoolCategory || "Primary (Class 1-5)";
        newUser.location = schoolLocation || "Block Center Area";

        // Check if the school is a new one and not in districtSchools list, if so add it
        const schoolExists = db.districtSchools.some((s: any) => s.code === schoolCode);
        if (!schoolExists) {
          db.districtSchools.push({
            code: schoolCode,
            name: schoolName || name,
            location: schoolLocation || "Block Center Area",
            attendancePercent: "100.0%",
            stockStatus: "Optimal",
            complaints: 0,
            mealServedToday: "No",
            distance: "Self-Registered",
            headmaster: name,
            contact: "+91 00000 00000"
          });
        }

        // Initialize stock for this specific schoolCode if they have none
        const stockExists = db.stock.some((s: any) => s.schoolCode === schoolCode);
        if (!stockExists) {
          // Clone INITIAL_STOCK with this schoolCode and 0.0 quantities
          const clonedStock = INITIAL_STOCK.map((item: any) => ({
            ...item,
            quantity: 0.0,
            schoolCode
          }));
          db.stock.push(...clonedStock);
        }
      } else {
        newUser.district = "All Zones Division";
        newUser.designation = "District Education Officer";
      }

      db.users.push(newUser);
      await writeDatabaseCloud(db);

      const token = createSessionToken(newUser);
      setSessionCookie(req, res, token);
      res.json({
        success: true,
        token,
        user: { username: newUser.username, name: newUser.name, role: newUser.role, schoolCode: newUser.schoolCode }
      });
    } catch (err: any) {
      console.error("Signup error:", err);
      res.status(500).json({ success: false, error: "Failed to sign up", details: err.message });
    }
  });

  // 2. LOGIN API endpoint
  app.post("/api/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ success: false, error: "Missing username or password." });
      }

      const db = await readDatabaseCloud();
      const user = db.users.find((u: any) => u.username.toLowerCase() === username.trim().toLowerCase());

      if (!user) {
        return res.status(401).json({ success: false, error: "Incorrect username or password." });
      }

      let isValid = false;
      const trimmedPassword = String(password).trim();

      if (user.passwordHash && user.passwordSalt) {
        isValid = verifyPassword(trimmedPassword, user.passwordHash, user.passwordSalt);
      } else if (user.isDemoSeed) {
        const envDemoPassword = (process.env.DEMO_PASSWORD || "").trim();
        if (!envDemoPassword) {
          return res.status(401).json({
            success: false,
            error: "Seeded demo accounts require DEMO_PASSWORD in .env, or please register a new account via the Create Account tab."
          });
        }
        isValid = constantTimeCompareStrings(trimmedPassword, envDemoPassword);
      }

      if (!isValid) {
        return res.status(401).json({ success: false, error: "Incorrect username or password." });
      }

      const token = createSessionToken(user);
      setSessionCookie(req, res, token);
      res.json({
        success: true,
        token,
        user: {
          username: user.username,
          name: user.name,
          role: user.role,
          schoolCode: user.schoolCode,
          type: user.type,
          category: user.category,
          location: user.location
        }
      });
    } catch (err: any) {
      console.error("Login error:", err);
      res.status(500).json({ success: false, error: "Failed to authenticate", details: err.message });
    }
  });

  // 3. LOGOUT API endpoint
  app.post("/api/logout", (req, res) => {
    clearSessionCookie(req, res);
    res.json({ success: true });
  });

  function extractCookieToken(req: express.Request): string | null {
    const cookieHeader = req.headers.cookie;
    if (!cookieHeader) return null;
    for (const part of cookieHeader.split(";")) {
      const [k, ...rest] = part.trim().split("=");
      if (k === "mdm_session") {
        return decodeURIComponent(rest.join("="));
      }
    }
    return null;
  }

  function getAuthenticatedUser(req: express.Request, db: any) {
    const authHeader = req.headers.authorization;
    let token: string | null = null;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    } else {
      token = extractCookieToken(req);
    }
    if (!token) return null;
    const verified = verifySessionToken(token);
    if (!verified) return null;
    return db.users.find((u: any) => u.username.toLowerCase() === verified.username.toLowerCase()) || null;
  }

  // Real-time Database read endpoint with verified session & multi-tenant isolation
  app.get("/api/data", async (req, res) => {
    try {
      const db = await readDatabaseCloud();
      const activeUser = getAuthenticatedUser(req, db);

      if (activeUser) {
        if (activeUser.role === "school") {
          const sc = activeUser.schoolCode;

          // Ensure stock records are initialized for this school code with 0.0 quantities
          const schoolStock = db.stock.filter((s: any) => s.schoolCode === sc);
          if (schoolStock.length === 0) {
            const clonedStock = INITIAL_STOCK.map((item: any) => ({ ...item, quantity: 0.0, schoolCode: sc }));
            db.stock.push(...clonedStock);
            await writeDatabaseCloud(db);
          }

          // Return only filtered data for this school (never user credentials)
          return res.json({
            meals: db.meals.filter((item: any) => item.schoolCode === sc),
            stock: db.stock.filter((item: any) => item.schoolCode === sc),
            expenses: db.expenses.filter((item: any) => item.schoolCode === sc),
            wages: db.wages.filter((item: any) => item.schoolCode === sc),
            complaints: db.complaints.filter((item: any) => item.schoolCode === sc),
            uploadedPhotos: db.uploadedPhotos.filter((item: any) => item.schoolCode === sc),
            districtSchools: db.districtSchools
          });
        } else if (activeUser.role === "officer") {
          // DEO sees all operational records, excluding user credentials
          return res.json(sanitizeOperationalPayload(db));
        }
      }

      // Unauthenticated requests only receive the public school directory for the signup dropdown
      res.json({ districtSchools: db.districtSchools || [] });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to read data", details: err.message });
    }
  });

  // Real-time Database write (sync) endpoint with verified session & isolation
  app.post("/api/save", async (req, res) => {
    try {
      const { meals, stock, expenses, wages, complaints, uploadedPhotos, districtSchools } = req.body;
      const db = await readDatabaseCloud();
      const activeUser = getAuthenticatedUser(req, db);

      if (!activeUser) {
        return res.status(401).json({ error: "Authentication required to save data." });
      }

      if (activeUser.role === "school") {
        const sc = activeUser.schoolCode;

        // Perform sync overwrite: update records belonging to this school
        if (meals) {
          const stampedMeals = meals.map((m: any) => ({ ...m, schoolCode: sc }));
          db.meals = db.meals.filter((m: any) => m.schoolCode !== sc).concat(stampedMeals);
        }
        if (stock) {
          const stampedStock = stock.map((s: any) => ({ ...s, schoolCode: sc }));
          db.stock = db.stock.filter((s: any) => s.schoolCode !== sc).concat(stampedStock);
        }
        if (expenses) {
          const stampedExpenses = expenses.map((e: any) => ({ ...e, schoolCode: sc, schoolName: activeUser.name }));
          db.expenses = db.expenses.filter((e: any) => e.schoolCode !== sc).concat(stampedExpenses);
        }
        if (wages) {
          const stampedWages = wages.map((w: any) => ({ ...w, schoolCode: sc }));
          db.wages = db.wages.filter((w: any) => w.schoolCode !== sc).concat(stampedWages);
        }
        if (complaints) {
          const stampedComplaints = complaints.map((c: any) => ({ ...c, schoolCode: sc, sender: activeUser.name }));
          db.complaints = db.complaints.filter((c: any) => c.schoolCode !== sc).concat(stampedComplaints);
        }
        if (uploadedPhotos) {
          const stampedPhotos = uploadedPhotos.map((p: any) => ({ ...p, schoolCode: sc }));
          db.uploadedPhotos = db.uploadedPhotos.filter((p: any) => p.schoolCode !== sc).concat(stampedPhotos);
        }

        await writeDatabaseCloud(db);
        return res.json({ success: true, message: "Database synchronized successfully in real-time." });
      }

      if (activeUser.role === "officer") {
        if (meals) db.meals = meals;
        if (stock) db.stock = stock;
        if (expenses) db.expenses = expenses;
        if (wages) db.wages = wages;
        if (complaints) db.complaints = complaints;
        if (uploadedPhotos) db.uploadedPhotos = uploadedPhotos;
        if (districtSchools) db.districtSchools = districtSchools;

        await writeDatabaseCloud(db);
        return res.json({ success: true, message: "Database synchronized successfully in real-time." });
      }

      return res.status(403).json({ error: "Forbidden role." });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to save data.", details: err.message });
    }
  });

  // Database Reset endpoint (Officer-only)
  app.post("/api/reset", async (req, res) => {
    try {
      const db = await readDatabaseCloud();
      const activeUser = getAuthenticatedUser(req, db);
      if (!activeUser) {
        return res.status(401).json({ error: "Authentication required." });
      }
      if (activeUser.role !== "officer") {
        return res.status(403).json({ error: "Only district officers can reset the database." });
      }

      const defaultData = {
        users: INITIAL_USERS,
        meals: INITIAL_MEALS,
        stock: INITIAL_STOCK,
        expenses: INITIAL_EXPENSES,
        wages: INITIAL_WAGES,
        complaints: INITIAL_COMPLAINTS,
        uploadedPhotos: INITIAL_PHOTOS,
        districtSchools: INITIAL_DISTRICT_SCHOOLS
      };
      await writeDatabaseCloud(defaultData);
      res.json({ success: true, message: "Database reset to seeded records successfully.", data: sanitizeOperationalPayload(defaultData) });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to reset database", details: err.message });
    }
  });

  // API endpoint to download operational database JSON (Officer-only, excludes user credentials)
  app.get("/api/download-db", async (req, res) => {
    try {
      const db = await readDatabaseCloud();
      const activeUser = getAuthenticatedUser(req, db);
      if (!activeUser) {
        return res.status(401).json({ error: "Authentication required." });
      }
      if (activeUser.role !== "officer") {
        return res.status(403).json({ error: "Only district officers can export the database." });
      }

      res.setHeader("Content-Type", "application/json");
      res.setHeader("Content-Disposition", 'attachment; filename="mdm-database.json"');
      res.send(JSON.stringify(sanitizeOperationalPayload(db), null, 2));
    } catch (err: any) {
      res.status(500).json({ error: "Failed to download database", details: err.message });
    }
  });

  // Vite middleware setup for full-stack Express + Vite App
  if (process.env.NODE_ENV !== "production") {
    try {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
        root: path.join(process.cwd(), "html-project"),
      });
      app.use(vite.middlewares);
    } catch (error: any) {
      console.error("Vite server failed to mount in dev mode, relying on Express native static handler:", error.message);
    }
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
