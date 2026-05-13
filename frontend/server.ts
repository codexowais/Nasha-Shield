import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  const isProductionBundle = (process.argv[1] || "").endsWith("server.cjs");

  app.use(express.json());

  // API Routes
  app.post("/api/analyze-relapse", (req, res) => {
    // Mock simulation for demo impact
    const responses = [
      {
        risk_level: "Stable",
        risk_score: 12,
        emotion_detected: ["Calm", "Reflective"],
        summary: "Patient shows consistent voice patterns. No immediate risk detected.",
        recommended_actions: ["Continue morning meditation", "Log daily mood"],
        needs_escalation: false
      },
      {
        risk_level: "Elevated",
        risk_score: 45,
        emotion_detected: ["Anxious", "Stressed"],
        summary: "Increased pitch volatility detected. Signs of acute stress.",
        recommended_actions: ["Engage in Ai breathwork", "Contact mentor"],
        needs_escalation: false
      },
      {
        risk_level: "Critical",
        risk_score: 88,
        emotion_detected: ["Panic", "Despair"],
        summary: "Severe vocal tremors and high speech speed. Immediate crisis intervention recommended.",
        recommended_actions: ["Connect to Emergency Response", "Voice Lock Protocol"],
        needs_escalation: true
      }
    ];

    // For demo, we rotate or pick based on some input if needed
    // Defaulting to Elevated for interesting UI state
    res.json(responses[1]);
  });

  app.post("/api/analyze-voice", (req, res) => {
    res.json({
      transcript: "I've been feeling a lot of pressure lately... I'm worried about tonight.",
      stress_score: 72,
      emotion_scores: {
        anxiety: 0.85,
        sadness: 0.42,
        calm: 0.12,
        instability: 0.68
      },
      voice_risk_level: "Warning",
      confidence: 0.94
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production" && !isProductionBundle) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
