import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy initialize Gemini client
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("مفتاح GEMINI_API_KEY غير متاح. يرجى تهيئته في لوحة Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Memory State for our assistant's mock database
let mockDbRecords = [
  { id: 1, name: "مستخدم تجريبي", email: "user@netlify.app", role: "Developer", created_at: "2026-06-30T10:00:00Z" },
  { id: 2, name: "مشروع لوحة التحكم", email: "mosaed-dashboard@github.com", role: "Project", created_at: "2026-06-30T12:30:00Z" },
];

let mockRepos = [
  { id: 1, name: "mosaed-ai-dashboard", description: "لوحة تحكم ذكية مدعومة بالذكاء الاصطناعي للمطورين", language: "TypeScript", stars: 12, status: "synchronized" },
  { id: 2, name: "netlify-database-connector", description: "رابط سريع لقواعد البيانات مع خدمات Netlify Serverless", language: "JavaScript", stars: 5, status: "pending_sync" },
  { id: 3, name: "pwa-downloadable-utility", description: "أداة تحويل مواقع الويب إلى تطبيقات قابلة للتثبيت", language: "HTML", stars: 8, status: "synchronized" }
];

let mockDeploys = [
  { id: "dep_1", site: "mosaed-ai-dashboard.netlify.app", branch: "main", status: "Ready", duration: "42s", time: "منذ 10 دقائق" },
  { id: "dep_2", site: "mosaed-ai-dashboard.netlify.app", branch: "main", status: "Building", duration: "12s", time: "جاري الآن..." },
];

// --- API ENDPOINTS ---

// Gemini Chat Endpoint
app.post("/api/gemini/chat", async (req, res) => {
  try {
    const { message, systemInstruction } = req.body;
    if (!message) {
      return res.status(400).json({ error: "الرجاء إدخال الرسالة" });
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: message,
      config: {
        systemInstruction: systemInstruction || "أنت مساعد ذكي ومحترف يدعى 'مساعد AI' لمساعدة المطورين في إدارة مشاريع GitHub، وربط قواعد البيانات بـ Netlify وتثبيت تطبيقات الويب PWA. أجب دائماً باللغة العربية بأسلوب راقٍ واحترافي مع توفير أمثلة برمجية واضحة عند الطلب.",
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: error.message || "حدث خطأ أثناء معالجة الطلب في خادم الذكاء الاصطناعي" });
  }
});

// GitHub Repos API
app.get("/api/github/repos", (req, res) => {
  res.json(mockRepos);
});

app.post("/api/github/repos", (req, res) => {
  const { name, description, language } = req.body;
  if (!name) return res.status(400).json({ error: "اسم المستودع مطلوب" });
  const newRepo = {
    id: mockRepos.length + 1,
    name,
    description: description || "لا يوجد وصف",
    language: language || "TypeScript",
    stars: 0,
    status: "synchronized"
  };
  mockRepos.unshift(newRepo);
  res.status(201).json(newRepo);
});

// Netlify Deploys API
app.get("/api/netlify/deploys", (req, res) => {
  res.json(mockDeploys);
});

app.post("/api/netlify/trigger-build", (req, res) => {
  const newDeploy = {
    id: `dep_${Date.now()}`,
    site: "mosaed-ai-dashboard.netlify.app",
    branch: "main",
    status: "Building",
    duration: "0s",
    time: "جاري الآن..."
  };
  mockDeploys.unshift(newDeploy);

  // Simulate build completion after 8 seconds
  setTimeout(() => {
    const dep = mockDeploys.find(d => d.id === newDeploy.id);
    if (dep) {
      dep.status = "Ready";
      dep.duration = "28s";
      dep.time = "منذ ثوانٍ قليلة";
    }
  }, 8000);

  res.json({ message: "تم إطلاق عملية بناء جديدة على Netlify بنجاح!", deploy: newDeploy });
});

// Database Simulator API
app.get("/api/db/status", (req, res) => {
  res.json({
    status: "Connected",
    provider: "Netlify Add-on Database (PostgreSQL)",
    latency: "14ms",
    tablesCount: 1,
    recordsCount: mockDbRecords.length,
    records: mockDbRecords
  });
});

app.post("/api/db/query", (req, res) => {
  const { query } = req.body;
  if (!query) return res.status(400).json({ error: "الرجاء كتابة الاستعلام" });

  const lowercaseQuery = query.toLowerCase().trim();

  if (lowercaseQuery.startsWith("select")) {
    res.json({
      success: true,
      headers: ["id", "name", "email", "role", "created_at"],
      rows: mockDbRecords,
      message: `تم استرجاع ${mockDbRecords.length} سجل بنجاح.`
    });
  } else if (lowercaseQuery.startsWith("insert")) {
    // Basic parser for demonstration
    // insert into users (name, email, role) values ('x', 'y', 'z')
    const match = query.match(/values\s*\(([^)]+)\)/i);
    if (match) {
      const parts = match[1].split(",").map((s: string) => s.replace(/['"]/g, "").trim());
      const name = parts[0] || "مستخدم جديد";
      const email = parts[1] || "new@example.com";
      const role = parts[2] || "Developer";
      const newRecord = {
        id: mockDbRecords.length + 1,
        name,
        email,
        role,
        created_at: new Date().toISOString()
      };
      mockDbRecords.push(newRecord);
      res.json({
        success: true,
        headers: ["id", "name", "email", "role", "created_at"],
        rows: [newRecord],
        message: "تم إضافة السجل الجديد بنجاح وقاعدة البيانات متزامنة مع Netlify!"
      });
    } else {
      res.status(400).json({ error: "صيغة INSERT غير مدعومة في المحاكي. استخدم: INSERT INTO users VALUES ('الاسم', 'الايميل', 'الدور')" });
    }
  } else {
    res.json({
      success: false,
      message: "الاستعلام مقبول، لكن محاكي قاعدة البيانات يدعم استعلامات SELECT و INSERT فقط لتوضيح الربط."
    });
  }
});


// --- VITE INTERFACES SETUP ---

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function start() {
  if (process.env.NODE_ENV !== "production") {
    // Development mode
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production mode
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server started on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
});
