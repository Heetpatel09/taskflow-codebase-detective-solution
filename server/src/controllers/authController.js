import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

function makeToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function setSessionCookie(res, user) {
  res.cookie("taskflow_token", makeToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

export async function register(req, res) {
  try {
    const { name, email, password } = req.body ?? {};
    if (typeof password !== "string" || password.length < 12) {
      return res.status(400).json({ message: "Password must be at least 12 characters long" });
    }
    if (!name || !email) return res.status(400).json({ message: "Name and email are required" });
    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: "Email already registered" });
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed });
    setSessionCookie(res, user);
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    console.error("Authentication registration failed:", error);
    res.status(500).json({ message: "Authentication request failed" });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body ?? {};
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password || "", user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    setSessionCookie(res, user);
    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error("Authentication login failed:", error);
    res.status(500).json({ message: "Authentication request failed" });
  }
}

export function getMe(req, res) {
  res.json({ user: publicUser(req.user) });
}

export function logout(_req, res) {
  res.clearCookie("taskflow_token");
  res.json({ message: "Logged out successfully" });
}
