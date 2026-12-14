import React, { useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import api from "./api";

function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("admin@taskflow.local");
  const [password, setPassword] = useState("Admin123!");
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
      const payload = mode === "register" ? { name, email, password } : { email, password };
      const { data } = await api.post(endpoint, payload);
      onLogin(data.user);
    } catch (err) { setError(err.response?.data?.message || (mode === "register" ? "Registration failed" : "Login failed")); }
  }
  function changeMode(nextMode) {
    setMode(nextMode);
    setError("");
  }
  return <div className="auth-card"><h1>Welcome to TaskFlow</h1><p>{mode === "register" ? "Create your TaskFlow account." : "Sign in to manage your projects."}</p>
    <form onSubmit={submit}>
      {mode === "register" && <label>Name<input value={name} onChange={e=>setName(e.target.value)} required /></label>}
      <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></label>
      <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></label>
      {error && <p className="error">{error}</p>}<button>{mode === "register" ? "Create Account" : "Sign in"}</button></form>
    <button type="button" className="secondary" onClick={()=>changeMode(mode === "login" ? "register" : "login")}>
      {mode === "login" ? "Sign Up" : "Log In"}
    </button>
    {mode === "login" && <small>Training demo: admin@taskflow.local / Admin123!</small>}</div>;
}

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [project, setProject] = useState("");
  const [search, setSearch] = useState("");
  const [openTaskId, setOpenTaskId] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentBody, setCommentBody] = useState("");
  const [commentError, setCommentError] = useState("");

  async function load() {
    try {
      const [s, t, p] = await Promise.all([api.get("/dashboard"), api.get("/tasks"), api.get("/projects")]);
      setStats(s.data); setTasks(t.data); setProjects(p.data);
      if (!project && p.data.length) setProject(p.data[0]._id);
    } catch (err) { setError(err.response?.data?.message || "Could not load dashboard"); }
  }
  useEffect(() => { load(); }, []);

  async function addTask(e) {
    e.preventDefault();
    try {
      await api.post("/tasks", { title, project });
      setTitle(""); load();
    } catch (err) { setError(err.response?.data?.message || "Could not create task"); }
  }
  async function completeTask(task) {
    try { await api.put(`/tasks/${task._id}`, { status: "done" }); load(); }
    catch (err) { setError(err.response?.data?.message || "Could not update task"); }
  }
  async function removeTask(id) {
    try { await api.delete(`/tasks/${id}`); load(); }
    catch (err) { setError(err.response?.data?.message || "Could not delete task"); }
  }
  async function openComments(taskId) {
    if (openTaskId === taskId) {
      setOpenTaskId(null);
      setComments([]);
      setCommentBody("");
      return;
    }
    setOpenTaskId(taskId);
    setCommentError("");
    try {
      const { data } = await api.get(`/tasks/${taskId}/comments`);
      setComments(data);
    } catch (err) {
      setComments([]);
      setCommentError(err.response?.data?.message || "Could not load comments");
    }
  }
  async function submitComment(e, taskId) {
    e.preventDefault();
    setCommentError("");
    if (!commentBody.trim()) {
      setCommentError("Comment cannot be empty");
      return;
    }
    try {
      await api.post(`/tasks/${taskId}/comments`, { body: commentBody });
      setCommentBody("");
      const { data } = await api.get(`/tasks/${taskId}/comments`);
      setComments(data);
    } catch (err) {
      setCommentError(err.response?.data?.message || "Could not add comment");
    }
  }
  const visibleTasks = tasks.filter(t => t.title.toLowerCase().includes(search.toLowerCase()));

  return <main className="container">
    <section className="hero"><div><p className="eyebrow">WORKSPACE OVERVIEW</p><h1>Your work, in one place.</h1><p>Plan projects, track tasks and keep your team moving.</p></div><div className="hero-mark">TF</div></section>
    {error && <p className="error">{error}</p>}
    <section className="stats">
      <div className="stat"><span>Total tasks</span><strong>{stats?.total ?? "—"}</strong></div>
      <div className="stat"><span>Completed</span><strong>{stats?.completed ?? "—"}</strong></div>
      <div className="stat"><span>In progress</span><strong>{stats?.inProgress ?? "—"}</strong></div>
      <div className="stat"><span>Completion</span><strong>{stats?.completionRate ?? 0}%</strong></div>
    </section>
    <section className="panel">
      <div className="section-head"><div><p className="eyebrow">TASK MANAGEMENT</p><h2>Tasks</h2></div>
        <input className="search" placeholder="Search tasks..." value={search} onChange={e=>setSearch(e.target.value)} /></div>
      <form className="new-task" onSubmit={addTask}>
        <input placeholder="What needs to be done?" value={title} onChange={e=>setTitle(e.target.value)} required />
        <select value={project} onChange={e=>setProject(e.target.value)}>{projects.map(p=><option key={p._id} value={p._id}>{p.name}</option>)}</select>
        <button>Add task</button>
      </form>
      <div className="task-list">{visibleTasks.map(task=><article className="task" key={task._id} onClick={()=>openComments(task._id)} style={{ cursor: "pointer" }}>
        <div><strong>{task.title}</strong><p>{task.project?.name || "Project"} · {task.assignee?.name || "Unassigned"}</p></div>
        <span className={`status ${task.status}`}>{task.status}</span>
        <div className="actions" onClick={e=>e.stopPropagation()}><button className="secondary" onClick={()=>completeTask(task)}>Complete</button><button className="danger" onClick={()=>removeTask(task._id)}>Delete</button></div>
        {openTaskId === task._id && <section className="comments-panel" style={{ width: "100%", gridColumn: "1 / -1" }} onClick={e=>e.stopPropagation()}>
          <h3>Comments</h3>
          {commentError && <p className="error">{commentError}</p>}
          {comments.length ? comments.map(comment=><div className="comment" key={comment._id} style={{ borderTop: "1px solid #ddd", padding: "8px 0" }}>
            <strong>{comment.author?.name || "Unknown author"}</strong>
            {comment.createdAt && <small> · {new Date(comment.createdAt).toLocaleString()}</small>}
            <p>{comment.body}</p>
          </div>) : <p className="empty">No comments yet.</p>}
          <form className="new-task" onSubmit={e=>submitComment(e, task._id)}>
            <input placeholder="Add a comment..." value={commentBody} onChange={e=>setCommentBody(e.target.value)} required />
            <button>Add comment</button>
          </form>
        </section>}
      </article>)}
      {!visibleTasks.length && <p className="empty">No tasks found.</p>}</div>
    </section>
    <section className="panel projects"><p className="eyebrow">YOUR WORKSPACES</p><h2>Projects</h2>
      {projects.map(p=><div className="project-row" key={p._id}><div><strong>{p.name}</strong><p>{p.description}</p></div><span>{p.owner?.name || "Owner"}</span></div>)}
    </section>
  </main>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/auth/me")
      .then(({ data }) => setUser(data.user))
      .catch(() => {
        setUser(null);
      })
      .finally(() => setSessionLoading(false));
  }, []);

  async function logout() {
    setAuthError("");
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Authentication logout failed:", error);
      setAuthError("Could not confirm logout with the server.");
    } finally {
      setUser(null);
      navigate("/");
    }
  }
  return <><header className="topbar"><Link to="/" className="brand"><span>TF</span> TaskFlow</Link>
    <div className="top-actions">{user ? <><span className="user-label">{user.name} · {user.role}</span><button className="secondary" onClick={logout}>Sign out</button></> : <span className="user-label">Codebase Detective Challenge</span>}</div>
  </header>
  {authError && <main className="container"><p className="error">{authError}</p></main>}
  {sessionLoading ? <main className="container"><p>Checking your session...</p></main> :
    <Routes><Route path="/" element={user ? <Dashboard /> : <Login onLogin={setUser} />} /><Route path="*" element={<Navigate to="/" />} /></Routes>}
  </>;
}
