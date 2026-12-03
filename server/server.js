import express from "express";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";

// Register all Mongoose models on startup so .populate() works everywhere
import "./models/User.js";
import "./models/Room.js";
import "./models/Announcement.js";
import "./models/Message.js";
import "./models/PushSubscription.js";

import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import announcementRoutes from "./routes/announcementRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import pushRoutes from "./routes/pushRoutes.js";
import { initChatSocket } from "./socket/chatSocket.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from server/.env in local development
dotenv.config({ path: path.resolve(__dirname, ".env") });

const app = express();
const server = http.createServer(app);

// Allow local Vite dev server AND the live Render HTTPS URL automatically
const allowedOrigins = [
  process.env.CLIENT_URL,
  process.env.RENDER_EXTERNAL_URL,
  "http://localhost:5173",
].filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true,
};

const io = new Server(server, {
  cors: corsOptions,
});

app.set("io", io);
initChatSocket(io);

app.use(cors(corsOptions));
app.use(express.json({ limit: "5mb" }));

// Health check route
app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    app: "Lamion Walking (ANNEX) Primary School PTA Web App",
    phase: 7,
    environment: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/push", pushRoutes);

// Serve the compiled React PWA frontend from client/dist when built (Production on Render)
const clientDistPath = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDistPath)) {
  app.use(
    express.static(clientDistPath, {
      setHeaders: (res, filePath) => {
        // Ensure browsers always check for Service Worker updates immediately
        if (filePath.endsWith("sw.js")) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        }
      },
    })
  );

  // Return React index.html for any non-API route (so refreshing /chat or /profile works)
  app.get("*", (req, res) => {
    if (req.path.startsWith("/api")) {
      return res.status(404).json({ message: "API route not found." });
    }
    res.sendFile(path.join(clientDistPath, "index.html"));
  });
}

const PORT = process.env.PORT || 4000;

const startServer = async () => {
  await connectDB();

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();