import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import {
  Upload,
  FileText,
  Download,
  Trash2,
  Clipboard,
  Send,
  X,
  Check,
  Bell,
  BellRing,
  Wifi,
} from 'lucide-react';

const SERVER_URL = `https://${window.location.hostname}:5000`;

console.log(SERVER_URL);

// --- Toast Component (In-App Visual) ---
const Toast = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bg = type === 'error' ? 'bg-red-500' : 'bg-emerald-600';

  return (
    <div
      className={`fixed bottom-4 left-4 ${bg} text-white px-6 py-3 rounded-lg shadow-xl flex items-center gap-3 animate-slide-up z-50`}
    >
      {type === 'success' && <Check size={18} />}
      <span className="font-medium">{message}</span>
    </div>
  );
};

function App() {
  const [files, setFiles] = useState([]);
  const [notes, setNotes] = useState([]);
  const [noteInput, setNoteInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [toast, setToast] = useState(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  // Refs to track previous state
  const lastNoteIdRef = useRef(null);
  const lastFileIdRef = useRef(null);
  const isFirstLoad = useRef(true);

  useEffect(() => {
    // 1. Initial Data Load
    fetchData();

    // 2. Check Permission on Load
    if (Notification.permission === 'granted') {
      setNotificationsEnabled(true);
    }

    // 3. Polling every 3 seconds
    const interval = setInterval(() => {
      fetchData(true);
    }, 3000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  // --- SYSTEM NOTIFICATION LOGIC ---
  const requestNotificationPermission = async () => {
    // 1. Ask Browser for Permission
    const permission = await Notification.requestPermission();

    if (permission === 'granted') {
      setNotificationsEnabled(true);
      showToast('System Notifications Enabled!', 'success');
      // Test Notification immediately
      new Notification('LocalSync Connected', {
        body: 'You will receive alerts here even if the browser is minimized.',
        icon: '/vite.svg', // Ensure vite.svg exists in public folder or remove this line
        requireInteraction: true, // Keeps notification on screen until clicked
      });
    } else {
      showToast('Permission Denied / Blocked', 'error');
      alert(
        "If blocked, check your browser Site Settings or 'Insecure Origins' flag.",
      );
    }
  };

  const sendSystemNotification = (title, body) => {
    // Only send if permission granted
    if (Notification.permission === 'granted') {
      // We DO NOT check document.hidden here so you can test it easily
      const notif = new Notification(title, {
        body,
        icon: '/vite.svg',
        silent: false, // Try to play sound
      });

      // Focus window on click
      notif.onclick = () => {
        window.focus();
        notif.close();
      };
    }
  };

  const fetchData = async (isBackground = false) => {
    try {
      const [filesRes, notesRes] = await Promise.all([
        axios.get(`${SERVER_URL}/api/files`),
        axios.get(`${SERVER_URL}/api/notes`),
      ]);

      const newFiles = filesRes.data;
      const newNotes = notesRes.data;

      // Skip notifications on the very first load
      if (!isFirstLoad.current && isBackground) {
        // Check Files
        if (newFiles.length > 0 && lastFileIdRef.current) {
          if (newFiles[0]._id !== lastFileIdRef.current) {
            sendSystemNotification(
              'New File Uploaded',
              `📄 ${newFiles[0].originalName}`,
            );
            showToast(`New file: ${newFiles[0].originalName}`, 'success');
          }
        }

        // Check Notes
        if (newNotes.length > 0 && lastNoteIdRef.current) {
          if (newNotes[0]._id !== lastNoteIdRef.current) {
            sendSystemNotification(
              'New Note Shared',
              `📝 ${newNotes[0].content}`,
            );
            showToast('New note received', 'success');
          }
        }
      }

      setFiles(newFiles);
      setNotes(newNotes);

      // Update refs
      if (newFiles.length > 0) lastFileIdRef.current = newFiles[0]._id;
      if (newNotes.length > 0) lastNoteIdRef.current = newNotes[0]._id;

      isFirstLoad.current = false;
    } catch (err) {
      console.error('Connection Error:', err);
    }
  };

  // --- Copy Logic (HTTP Compatible) ---
  const copyToClipboard = (id, text) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
      document.execCommand('copy');
      setCopiedId(id);
      showToast('Copied to clipboard!');
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      showToast('Copy failed - Browser blocked it', 'error');
      console.error(err);
    }

    document.body.removeChild(textArea);
  };

  // --- Handlers ---
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 100 * 1024 * 1024) {
      showToast('File too large (>100MB)', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    try {
      await axios.post(`${SERVER_URL}/api/upload`, formData);
      fetchData();
      showToast('File uploaded successfully');
    } catch (error) {
      showToast('Upload failed', 'error');
      console.error(error);
    } finally {
      setUploading(false);
    }
  };

  const handlePostNote = async () => {
    if (!noteInput.trim()) return;
    try {
      await axios.post(`${SERVER_URL}/api/notes`, { content: noteInput });
      setNoteInput('');
      fetchData();
    } catch (err) {
      showToast('Failed to send note', 'error');
      console.error(err);
    }
  };

  const deleteItem = async (type, id) => {
    if (!confirm('Are you sure?')) return;
    try {
      await axios.delete(`${SERVER_URL}/api/${type}/${id}`);
      fetchData();
      showToast('Item deleted');
    } catch (err) {
      showToast('Delete failed', 'error');
      console.error(err);
    }
  };

  const formatSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-indigo-100">
      {/* Navbar */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg text-white">
              <Wifi size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                LocalSync
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                Host: {window.location.hostname}
              </div>
            </div>
          </div>

          <button
            onClick={requestNotificationPermission}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition border ${
              notificationsEnabled
                ? 'bg-green-50 text-green-700 border-green-200 cursor-default'
                : 'bg-indigo-600 text-white border-transparent hover:bg-indigo-700 shadow-sm'
            }`}
          >
            {notificationsEnabled ? <BellRing size={16} /> : <Bell size={16} />}
            {notificationsEnabled
              ? 'System Alerts Active'
              : 'Enable System Alerts'}
          </button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-[calc(100vh-8rem)]">
          {/* LEFT COLUMN: Files (8/12 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6 h-full">
            {/* Upload Area */}
            <div className="bg-white p-8 rounded-2xl shadow-sm border-2 border-dashed border-indigo-100 hover:border-indigo-300 transition-colors group cursor-pointer">
              <input
                type="file"
                id="fileInput"
                className="hidden"
                onChange={handleFileUpload}
              />
              <label
                htmlFor="fileInput"
                className="cursor-pointer w-full h-full flex flex-col items-center justify-center gap-4"
              >
                <div
                  className={`p-4 rounded-full ${uploading ? 'bg-indigo-50 animate-bounce' : 'bg-indigo-50 group-hover:bg-indigo-100'} transition`}
                >
                  <Upload className="w-8 h-8 text-indigo-600" />
                </div>
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-slate-700">
                    {uploading
                      ? 'Uploading to Network...'
                      : 'Click to Upload File'}
                  </h3>
                  <p className="text-slate-400 text-sm mt-1">
                    Supports Documents, Images, Zips (Max 100MB)
                  </p>
                </div>
              </label>
            </div>

            {/* File List */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex-1 overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <h2 className="font-semibold text-slate-700 flex items-center gap-2">
                  <FileText className="text-indigo-500" size={20} /> Shared
                  Files
                </h2>
                <span className="text-xs font-medium px-2 py-1 bg-slate-200 rounded-full text-slate-600">
                  {files.length}
                </span>
              </div>

              <div className="overflow-y-auto p-2 space-y-2 flex-1">
                {files.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400">
                    <FileText size={48} className="mb-4 opacity-20" />
                    <p>No files shared yet</p>
                  </div>
                ) : (
                  files.map((file) => (
                    <div
                      key={file._id}
                      className="group flex items-center justify-between p-4 hover:bg-slate-50 rounded-xl transition-colors border border-transparent hover:border-slate-100"
                    >
                      <div className="flex items-center gap-4 overflow-hidden">
                        <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center shrink-0">
                          <FileText size={24} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">
                            {file.originalName}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                            <span>{formatSize(file.size)}</span>
                            <span>•</span>
                            <span>
                              {new Date(file.uploadedAt).toLocaleTimeString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <a
                          href={`${SERVER_URL}/files/${file.filename}`}
                          download={file.originalName}
                          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                        >
                          <Download size={20} />
                        </a>
                        <button
                          onClick={() => deleteItem('files', file._id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Clipboard (4/12 cols) */}
          <div className="lg:col-span-4 flex flex-col h-full bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <h2 className="font-semibold text-slate-700 flex items-center gap-2">
                <Clipboard className="text-orange-500" size={20} /> Shared
                Clipboard
              </h2>
            </div>

            <div className="p-4 bg-white border-t border-slate-100">
              <div className="relative">
                <input
                  type="text"
                  className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition text-sm"
                  placeholder="Type text or paste link..."
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handlePostNote()}
                />
                <button
                  onClick={handlePostNote}
                  className="absolute right-2 top-2 p-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition shadow-sm"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/30">
              {notes.length === 0 && (
                <div className="h-32 flex items-center justify-center text-slate-400 text-sm italic">
                  Clipboard is empty...
                </div>
              )}
              {notes.map((note) => (
                <div
                  key={note._id}
                  onClick={() => copyToClipboard(note._id, note.content)}
                  className={`
                            relative group p-4 rounded-xl border cursor-pointer transition-all duration-200
                            ${
                              copiedId === note._id
                                ? 'bg-emerald-50 border-emerald-200 scale-[1.02]'
                                : 'bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md'
                            }
                        `}
                >
                  {copiedId === note._id && (
                    <div className="absolute top-2 right-2 flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-100 px-2 py-1 rounded-md">
                      <Check size={12} /> Copied
                    </div>
                  )}

                  <p className="text-slate-700 text-sm whitespace-pre-wrap wrap-break-word pr-6 leading-relaxed">
                    {note.content}
                  </p>

                  <div className="flex justify-between items-center mt-3 pt-3 border-t border-slate-100">
                    <span className="text-[10px] text-slate-400 font-medium">
                      {new Date(note.createdAt).toLocaleTimeString()}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteItem('notes', note._id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-red-500 rounded-md hover:bg-red-50 transition"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}

export default App;
