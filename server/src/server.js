import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import authRoutes from "./routes/authRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";

dotenv.config();

const jwtSecret = process.env.JWT_SECRET;
if (
  !jwtSecret ||
  jwtSecret.length < 32 ||
  jwtSecret === "replace-this-local-training-secret" ||
  jwtSecret === "<generate-a-strong-random-32+-char-secret>"
) {
  console.error("JWT_SECRET must be set to a strong secret of at least 32 characters.");
  process.exit(1);
}

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body exceeds the 10 KB limit." });
  }
  res.status(500).json({ message: "Internal server error" });
});

const port = process.env.PORT || 5001;
mongoose.connect(process.env.MONGO_URI)
  .then(() => app.listen(port, () => console.log(`TaskFlow API listening on ${port}`)))
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
