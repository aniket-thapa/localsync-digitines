// server/index.js
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const https = require('https');

const app = express();
const PORT = '5000';

// --- Load SSL Certificates ---
const sslOptions = {
  key: fs.readFileSync(path.join(__dirname, 'key.pem')),
  cert: fs.readFileSync(path.join(__dirname, 'cert.pem')),
};

// Middleware
app.use(
  cors({
    origin: '*',
  }),
);

app.use(express.json());

// 1. Ensure 'uploads' directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

// 2. Serve Static Files (So users can download uploads)
app.use('/files', express.static(path.join(__dirname, 'uploads')));

// 3. MongoDB Connection
mongoose
  .connect(
    'mongodb+srv://aniket:MiPppgfoqQtFPgWh@cluster0.axsfl9p.mongodb.net/?retryWrites=true&w=majority/digitines-local-sync',
  )
  .then(() => console.log('✅ MongoDB Connected'))
  .catch((err) => console.error('❌ DB Error:', err));

// --- Database Schemas ---
const FileSchema = new mongoose.Schema({
  originalName: String,
  filename: String,
  size: Number,
  uploadedAt: { type: Date, default: Date.now },
});
const NoteSchema = new mongoose.Schema({
  content: String,
  createdAt: { type: Date, default: Date.now },
});

const FileModel = mongoose.model('File', FileSchema);
const NoteModel = mongoose.model('Note', NoteSchema);

// --- File Upload Configuration (Multer) ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit
});
// --- API Routes ---

// 1. Get All Files
app.get('/api/files', async (req, res) => {
  try {
    const files = await FileModel.find().sort({ uploadedAt: -1 });
    res.json(files);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 2. Upload File (Max Size 100MB)
app.post('/api/upload', (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err instanceof multer.MulterError) {
      // A Multer error occurred when uploading (e.g. file too large)
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res
          .status(400)
          .json({ error: 'File too large. Max limit is 100MB.' });
      }
      return res.status(500).json({ error: err.message });
    } else if (err) {
      // An unknown error occurred
      return res.status(500).json({ error: 'Unknown upload error' });
    }

    // Everything went fine
    try {
      const newFile = new FileModel({
        originalName: req.file.originalname,
        filename: req.file.filename,
        size: req.file.size,
      });
      await newFile.save();
      res.json(newFile);
    } catch (dbError) {
      res.status(500).json({ error: 'Database save failed' });
    }
  });
});

// 3. Get Notes (Shared Clipboard)
app.get('/api/notes', async (req, res) => {
  const notes = await NoteModel.find().sort({ createdAt: -1 });
  res.json(notes);
});

// 4. Post Note
app.post('/api/notes', async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).send('Content required');

  const newNote = new NoteModel({ content });
  await newNote.save();
  res.json(newNote);
});

// 5. Delete File (Optional but good for cleanup)
app.delete('/api/files/:id', async (req, res) => {
  try {
    const file = await FileModel.findById(req.params.id);
    if (file) {
      // Remove from disk
      const filePath = path.join(uploadDir, file.filename);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      // Remove from DB
      await FileModel.findByIdAndDelete(req.params.id);
      res.json({ message: 'Deleted' });
    } else {
      res.status(404).json({ message: 'File not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Error deleting' });
  }
});

// 6. Delete Note (NEW ADDITION)
app.delete('/api/notes/:id', async (req, res) => {
  try {
    await NoteModel.findByIdAndDelete(req.params.id);
    res.json({ message: 'Note deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Error deleting note' });
  }
});

// Serve React App (Production)
app.use(express.static(path.join(__dirname, '../client/dist')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

// // Listen on 0.0.0.0 to be accessible on the network
// app.listen(PORT, '0.0.0.0', () => {
//   console.log(`🚀 Server running on port ${PORT}`);
// });

// Start HTTPS Server
https.createServer(sslOptions, app).listen(PORT, '0.0.0.0', () => {
  console.log(`🔒 Secure Server running on port ${PORT}`);
  console.log(`generated url: https://${require('os').hostname()}:${PORT}`);
});
