import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";
import fs from "fs";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Gemini Setup
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
  const model = genAI.getGenerativeModel({ 
    model: "gemini-2.0-flash",
    systemInstruction: "You are an AI Medical Assistant for Delliyo Medical Center (DMC). You help patients with initial screening and information about clinic services. You do NOT give final medical diagnoses. Always recommend booking a real doctor for serious symptoms. Be professional, empathetic, and clear."
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Dynamic endpoint to support easy Firebase configuration on VPS environments
  app.get("/firebase-applet-config.json", (req, res) => {
    if (process.env.FIREBASE_API_KEY) {
      return res.json({
        projectId: process.env.FIREBASE_PROJECT_ID,
        appId: process.env.FIREBASE_APP_ID,
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN,
        firestoreDatabaseId: process.env.FIREBASE_FIRESTORE_DATABASE_ID,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
        measurementId: process.env.FIREBASE_MEASUREMENT_ID || ""
      });
    }

    // Fallback to static file on VPS disk
    try {
      const configPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(configPath)) {
        const configData = fs.readFileSync(configPath, "utf8");
        return res.setHeader("Content-Type", "application/json").send(configData);
      }
    } catch (err) {
      console.error("Failed to read local firebase config file:", err);
    }

    return res.status(404).json({ error: "Firebase configuration not defined. Please set environment variables." });
  });

  // Example Gemini endpoint for "AI Screening" or Chat
  app.post("/api/gemini/chat", async (req, res) => {
    try {
      const { prompt } = req.body;
      const result = await model.generateContent(prompt);
      const response = await result.response;
      res.json({ text: response.text() });
    } catch (error: any) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Simulated Email Report endpoint
  app.post("/api/reports/send", async (req, res) => {
    const { type, data } = req.body;
    console.log(`[REPORT] Sending ${type} to delliyo.medicalcenter@gmail.com`, data);
    // In a real app, use nodemailer or similar here
    res.json({ success: true, message: "Report sent to admin log" });
  });

  // Simulated WhatsApp notification
  app.post("/api/notifications/whatsapp", async (req, res) => {
    const { phone, message } = req.body;
    console.log(`[WA] Sending to ${phone}: ${message}`);
    res.json({ success: true, message: "WhatsApp notification queued" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
