import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { getMe, login, logout, register } from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({
    message: "Too many authentication attempts, please try again later"
  })
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/logout", logout);
router.get("/me", protect, getMe);
export default router;
