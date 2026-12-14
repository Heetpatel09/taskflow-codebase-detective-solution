import Task from "../models/Task.js";

export async function getDashboard(req, res) {
  const tasks = await Task.find({
    $or: [{ createdBy: req.user._id }, { assignee: req.user._id }]
  });
  const total = tasks.length;
  const completed = tasks.filter((task) => task.status === "done").length;
  const inProgress = tasks.filter((task) => task.status === "in-progress").length;
  const pending = tasks.filter((task) => task.status === "todo").length;

  res.json({
    total,
    completed,
    inProgress,
    pending,
    completionRate: total ? Math.round((completed / total) * 100) : 0
  });
}
