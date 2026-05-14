import React, { useState, useEffect } from 'react';
import { Bell, Plus, Check, AlertCircle, X } from 'lucide-react';
import api from '../lib/api';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [meta, setMeta]     = useState(null);
  const [page, setPage]     = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm]     = useState({ user_id: '', title: '', message: '', type: 'info' });
  const [sending, setSending] = useState(false);

  const fetchNotifications = async (p = 1) => {
    setLoading(true);
    try {
      const res = await api.get(`/notifications?page=${p}&limit=10`);
      setNotifications(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta || null);
      setPage(p);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchNotifications(1); }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post('/notifications', form);
      setShowForm(false);
      setForm({ user_id: '', title: '', message: '', type: 'info' });
      fetchNotifications(1);
    } catch (err) { alert(err.message); }
    finally { setSending(false); }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, is_read: true } : n));
    } catch (err) { alert(err.message); }
  };

  const typeColor = { info:'blue', warning:'amber', success:'emerald', error:'rose', promotion:'purple' };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Notification Center</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Send and manage notifications — stored in DB.</p>
        </div>
        <button onClick={() => setShowForm(true)} className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 font-medium flex items-center gap-2">
          <Plus size={16}/> Send Notification
        </button>
      </div>

      {error && <div className="p-4 bg-red-50 text-red-600 rounded-lg flex items-center"><AlertCircle className="mr-2"/>{error}</div>}

      {showForm && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-6">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Send Notification</h2>
          <form onSubmit={handleSend} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">User ID *</label>
              <input required value={form.user_id} onChange={e => setForm(f=>({...f,user_id:e.target.value}))}
                placeholder="MongoDB ObjectId"
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-gray-50 dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/50"/>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Type</label>
              <select value={form.type} onChange={e => setForm(f=>({...f,type:e.target.value}))}
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-gray-50 dark:bg-gray-900 focus:outline-none">
                {['info','warning','success','error','promotion'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title *</label>
              <input required value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))}
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-gray-50 dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/50"/>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Message *</label>
              <textarea required rows={3} value={form.message} onChange={e => setForm(f=>({...f,message:e.target.value}))}
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-gray-50 dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/50"/>
            </div>
            <div className="sm:col-span-2 flex gap-3">
              <button type="submit" disabled={sending} className="px-4 py-2 bg-primary text-white rounded-lg disabled:opacity-50 font-medium">
                {sending ? 'Sending...' : 'Send'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg flex items-center gap-1">
                <X size={16}/> Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="flex justify-center items-center h-40"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"/></div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-12 text-gray-500">No notifications in the database.</div>
        ) : notifications.map(n => {
          const c = typeColor[n.type] || 'blue';
          return (
            <div key={n._id} className={`flex items-start gap-4 p-4 bg-white dark:bg-gray-800 rounded-2xl border shadow-sm ${n.is_read ? 'opacity-60' : ''}`}>
              <div className={`p-2 rounded-xl bg-${c}-100 dark:bg-${c}-900/30`}>
                <Bell size={18} className={`text-${c}-600`}/>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-gray-900 dark:text-white text-sm">{n.title}</span>
                  <span className={`px-1.5 py-0.5 rounded text-xs bg-${c}-100 text-${c}-700 capitalize`}>{n.type}</span>
                  {n.is_read && <span className="px-1.5 py-0.5 rounded text-xs bg-gray-100 text-gray-500">Read</span>}
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{n.message}</p>
                <p className="text-xs text-gray-400 mt-1">{new Date(n.created_at).toLocaleString()} · User: {n.user_id?.email || n.user_id}</p>
              </div>
              {!n.is_read && (
                <button onClick={() => handleMarkRead(n._id)} className="p-2 text-gray-400 hover:text-emerald-500 hover:bg-emerald-50 rounded-lg" title="Mark as read">
                  <Check size={16}/>
                </button>
              )}
            </div>
          );
        })}
      </div>
      {!loading && meta && (
        <div className="flex justify-between text-sm text-gray-500 mt-2">
          <span>Page {meta.page} of {meta.totalPages} ({meta.totalDocs} total)</span>
          <div className="flex gap-1">
            <button onClick={() => fetchNotifications(page-1)} disabled={!meta.hasPrevPage} className="px-3 py-1 rounded bg-gray-100 disabled:opacity-50">Prev</button>
            <button onClick={() => fetchNotifications(page+1)} disabled={!meta.hasNextPage} className="px-3 py-1 rounded bg-gray-100 disabled:opacity-50">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
