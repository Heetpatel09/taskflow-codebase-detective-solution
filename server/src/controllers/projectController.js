import mongoose from "mongoose";
import Project from "../models/Project.js";
import Task from "../models/Task.js";
import Comment from "../models/Comment.js";

export async function listProjects(req, res) {
  const projects = await Project.find({ $or: [{ owner: req.user._id }, { members: req.user._id }] })
    .populate("owner", "name email")
    .sort({ createdAt: -1 });
  res.json(projects);
}

export async function createProject(req, res) {
  const { name, description } = req.body;
  if (!name?.trim()) return res.status(400).json({ message: "Project name is required" });
  const project = await Project.create({ name, description, owner: req.user._id, members: [req.user._id] });
  res.status(201).json(project);
}

export async function updateProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resource ID format" });
  }

  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ message: "Project not found" });
  if (req.user.role !== "admin" && project.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: "Not authorized" });
  }

  const updates = {};
  for (const field of ["name", "description"]) {
    if (Object.hasOwn(req.body ?? {}, field)) updates[field] = req.body[field];
  }

  const updatedProject = await Project.findByIdAndUpdate(
    project._id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!updatedProject) return res.status(404).json({ message: "Project not found" });
  res.json(updatedProject);
}

export async function deleteProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resource ID format" });
  }

  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ message: "Project not found" });
  if (req.user.role !== "admin" && project.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: "Not authorized" });
  }

  const tasks = await Task.find({ project: project._id }).select("_id");
  const taskIds = tasks.map((task) => task._id);
  await Comment.deleteMany({ task: { $in: taskIds } });
  await Task.deleteMany({ project: project._id });
  await project.deleteOne();
  res.json({ message: "Project deleted" });
}
