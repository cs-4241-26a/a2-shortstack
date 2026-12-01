const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

// In-memory dataset (3+ fields + 1 derived)
let todos = [];

let nextId = 4;

/**
 * high   -> 1 day
 * medium -> 3 days
 * low    -> 7 days
 */
function computeDeadline(creationDate, priority) {
  const date = new Date(creationDate);
  let daysToAdd = 3; // medium as default

  if (priority === 'high') daysToAdd = 1;
  else if (priority === 'low') daysToAdd = 7;

  date.setDate(date.getDate() + daysToAdd);
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml'
};

function sendJSON(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;

  // GET all todos
  if (req.method === 'GET' && pathname === '/api/todos') {
    return sendJSON(res, 200, todos);
  }

  // POST new todo
  if (req.method === 'POST' && pathname === '/api/todos') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const incoming = JSON.parse(body);

        // validation for task
        if (!incoming.task || !incoming.priority) {
          return sendJSON(res, 400, { error: 'task and priority are required' });
        }

        const creation_date = incoming.creation_date || new Date().toISOString().slice(0, 10);

        // field logic for deadline
        const deadline = computeDeadline(creation_date, incoming.priority);

        const newTodo = {
          id: nextId++,
          task: incoming.task.trim(),
          priority: incoming.priority,
          creation_date,
          deadline
        };

        todos.push(newTodo);
        sendJSON(res, 201, newTodo);
      } catch (e) {
        sendJSON(res, 400, { error: 'Invalid JSON' });
      }
    });
    return;
  }

  // DELETE a todo
  if (req.method === 'DELETE' && pathname.startsWith('/api/todos/')) {
    const id = parseInt(pathname.split('/').pop(), 10);
    const index = todos.findIndex(t => t.id === id);
    if (index === -1) {
      return sendJSON(res, 404, { error: 'Todo not found' });
    }
    const removed = todos.splice(index, 1)[0];
    return sendJSON(res, 200, removed);
  }

  // CORS access
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  // static files
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(PUBLIC_DIR, filePath);

  // prevent path traversal
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  serveStatic(req, res, filePath);
});


// port for local hosting
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Todo server running at http://localhost:${PORT}`);
  console.log('Open http://localhost:3000 in your browser');
});
