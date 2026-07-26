const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Ensure directories exist
const dataDir = path.join(__dirname, 'data');
const backupsDir = path.join(dataDir, 'backups');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir);

// SQLite connection
const dbPath = path.join(dataDir, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database.');
    createTables();
  }
});

function createTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      category TEXT,
      priority TEXT,
      deadline TEXT,
      duration INTEGER DEFAULT 60,
      recurrence TEXT DEFAULT 'none',
      status TEXT DEFAULT 'todo'
    )
  `);
}

// Backup Daemon
function runBackup() {
  try {
    if (!fs.existsSync(dbPath)) return;
    const dateStr = new Date().toISOString().split('T')[0];
    const backupFile = path.join(backupsDir, `database-${dateStr}.sqlite`);
    
    fs.copyFileSync(dbPath, backupFile);
    console.log(`Backup created successfully: ${backupFile}`);
  } catch (e) {
    console.error('Failed to create database backup:', e);
  }
}

// Run backup on startup and schedule every 24 hours
runBackup();
setInterval(runBackup, 24 * 60 * 60 * 1000);

// API Endpoints
app.get('/api/tasks', (req, res) => {
  db.all('SELECT * FROM tasks', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/tasks', (req, res) => {
  const { id, title, description, category, priority, deadline, duration, recurrence, status } = req.body;
  const sql = `INSERT INTO tasks (id, title, description, category, priority, deadline, duration, recurrence, status) 
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  const params = [id, title, description, category, priority, deadline, duration, recurrence, status];
  
  db.run(sql, params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id });
  });
});

app.put('/api/tasks/:id', (req, res) => {
  const { title, description, category, priority, deadline, duration, recurrence, status } = req.body;
  const sql = `UPDATE tasks SET title = ?, description = ?, category = ?, priority = ?, deadline = ?, duration = ?, recurrence = ?, status = ? WHERE id = ?`;
  const params = [title, description, category, priority, deadline, duration, recurrence, status, req.params.id];
  
  db.run(sql, params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Task updated successfully' });
  });
});

app.delete('/api/tasks/:id', (req, res) => {
  db.run('DELETE FROM tasks WHERE id = ?', req.params.id, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Task deleted successfully' });
  });
});

// Fallback to SPA index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
