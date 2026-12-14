import mongoose from "mongoose";
import Task from "../models/Task.js";
import Comment from "../models/Comment.js";
import Project from "../models/Project.js";

function canAccessProject(project, user) {
  const userId = user._id.toString();
  return user.role === "admin"
    || project.owner.toString() === userId
    || project.members.some((member) => member.toString() === userId);
}

export async function listTasks(req, res) {
  const filter = {};

  if (req.user.role !== "admin") {
    const accessibleProjects = await Project.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }]
    }).select("_id");
    const accessibleIds = accessibleProjects.map((project) => project._id.toString());

    if (req.query.project !== undefined) {
      if (typeof req.query.project !== "string" || !mongoose.isValidObjectId(req.query.project)) {
        return res.status(400).json({ message: "Invalid resource ID format" });
      }
      if (!accessibleIds.includes(req.query.project.toLowerCase())) {
        return res.status(403).json({ message: "No access to this project" });
      }
      filter.project = req.query.project;
    } else {
      filter.project = { $in: accessibleIds };
    }
  } else if (req.query.project !== undefined) {
    if (typeof req.query.project !== "string" || !mongoose.isValidObjectId(req.query.project)) {
      return res.status(400).json({ message: "Invalid resource ID format" });
    }
    filter.project = req.query.project;
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.search !== undefined) {
    if (typeof req.query.search !== "string") {
      return res.status(400).json({ message: "Search query must be a string" });
    }
    if (req.query.search.length > 100) {
      return res.status(400).json({ message: "Search query must be 100 characters or fewer" });
    }
    const escapedSearch = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.title = { $regex: escapedSearch, $options: "i" };
  }

  const tasks = await Task.find(filter)
    .populate("assignee", "name email")
    .populate("createdBy", "name email")
    .populate("project", "name")
    .sort({ createdAt: -1 });
  res.json(tasks);
}

export async function createTask(req, res) {
  const { title, description, project, assignee, priority, dueDate } = req.body;
  if (!title || !project) return res.status(400).json({ message: "Title and project are required" });

  if (typeof project !== "string" || !mongoose.isValidObjectId(project)) {
    return res.status(400).json({ message: "Invalid resource ID format" });
  }
  const projectRecord = await Project.findById(project);
  if (!projectRecord) return res.status(404).json({ message: "Project not found" });
  const userId = req.user._id.toString();
  if (projectRecord.owner.toString() !== userId
    && !projectRecord.members.some((member) => member.toString() === userId)) {
    return res.status(403).json({ message: "No access to this project" });
  }

  if (assignee !== undefined && assignee !== null && assignee !== "") {
    if (typeof assignee !== "string" || !mongoose.isValidObjectId(assignee)) {
      return res.status(400).json({ message: "Invalid resource ID format" });
    }
    const assigneeId = assignee.toLowerCase();
    const projectMemberIds = [
      projectRecord.owner.toString(),
      ...projectRecord.members.map((member) => member.toString())
    ];
    if (!projectMemberIds.includes(assigneeId)) {
      return res.status(400).json({ message: "Assignee is not a project member" });
    }
  }

  const taskData = { title, description, project, priority, dueDate, createdBy: req.user._id };
  if (assignee !== undefined && assignee !== null && assignee !== "") taskData.assignee = assignee;
  const task = await Task.create(taskData);
  res.status(201).json(task);
}

export async function updateTask(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resource ID format" });
  }

  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: "Task not found" });
  const project = await Project.findById(task.project);
  if (!project) return res.status(404).json({ message: "Project not found" });
  if (!canAccessProject(project, req.user)) {
    return res.status(403).json({ message: "Not authorized" });
  }

  const updates = {};
  for (const field of ["title", "description", "status", "priority", "assignee", "dueDate"]) {
    if (Object.hasOwn(req.body ?? {}, field)) updates[field] = req.body[field];
  }
  if (Object.hasOwn(updates, "assignee")) {
    if (updates.assignee === "") {
      updates.assignee = null;
    } else if (updates.assignee !== null) {
      if (typeof updates.assignee !== "string" || !mongoose.isValidObjectId(updates.assignee)) {
        return res.status(400).json({ message: "Invalid resource ID format" });
      }
      const assigneeId = updates.assignee.toLowerCase();
      const projectMemberIds = [
        project.owner.toString(),
        ...project.members.map((member) => member.toString())
      ];
      if (!projectMemberIds.includes(assigneeId)) {
        return res.status(400).json({ message: "Assignee is not a project member" });
      }
    }
  }

  const updatedTask = await Task.findByIdAndUpdate(
    task._id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!updatedTask) return res.status(404).json({ message: "Task not found" });
  res.json(updatedTask);
}

export async function deleteTask(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resource ID format" });
  }

  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: "Task not found" });
  const project = await Project.findById(task.project);
  if (!project) return res.status(404).json({ message: "Project not found" });
  if (!canAccessProject(project, req.user)) {
    return res.status(403).json({ message: "Not authorized" });
  }

  await Comment.deleteMany({ task: task._id });
  await task.deleteOne();
  res.json({ message: "Task deleted" });
}

export async function addComment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resource ID format" });
  }

  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: "Task not found" });
  const project = await Project.findById(task.project);
  if (!project) return res.status(404).json({ message: "Project not found" });
  if (!canAccessProject(project, req.user)) {
    return res.status(403).json({ message: "Not authorized" });
  }

  const { body } = req.body ?? {};
  if (typeof body !== "string" || !body.trim()) {
    return res.status(400).json({ message: "Comment cannot be empty" });
  }
  const comment = await Comment.create({ task: task._id, author: req.user._id, body });
  res.status(201).json(comment);
}

export async function getComments(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resource ID format" });
  }

  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: "Task not found" });
  const project = await Project.findById(task.project);
  if (!project) return res.status(404).json({ message: "Project not found" });
  if (!canAccessProject(project, req.user)) {
    return res.status(403).json({ message: "Not authorized" });
  }

  const comments = await Comment.find({ task: task._id })
    .populate("author", "name")
    .sort({ createdAt: 1 });
  res.json(comments);
}
