import React, { useState, useEffect } from 'react';
import { MessageSquare, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import api from '../lib/api';

export default function Conversations() {
  const [conversations, setConversations] = useState([]);
  const [meta, setMeta]     = useState(null);
  const [page, setPage]     = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);
  const [expanded, setExpanded] = useState(null);

  const fetchConversations = async (p = 1) => {
    setLoading(true);
    try {
      const res = await api.get(`/conversations?page=${p}&limit=10`);
      setConversations(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta || null);
      setPage(p);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchConversations(1); }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Customer Conversations</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">All chat sessions fetched from the database.</p>
      </div>

      {error && <div className="p-4 bg-red-50 text-red-600 rounded-lg flex items-center"><AlertCircle className="mr-2"/>{error}</div>}

      {loading ? (
        <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"/></div>
      ) : conversations.length === 0 ? (
        <div className="text-center py-16 text-gray-500">No conversations in the database.</div>
      ) : (
        <div className="space-y-3">
          {conversations.map(conv => (
            <div key={conv._id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
              <button className="w-full flex items-center gap-4 p-4 text-left hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                onClick={() => setExpanded(expanded === conv._id ? null : conv._id)}>
                <div className="p-2 rounded-xl bg-primary/10"><MessageSquare size={18} className="text-primary"/></div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 dark:text-white text-sm">{conv.user_id?.email || conv.user_id || 'Unknown User'}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Session: {conv.session_id} · {conv.messages?.length || 0} messages · {new Date(conv.created_at).toLocaleString()}</p>
                </div>
                {expanded === conv._id ? <ChevronUp size={16} className="text-gray-400"/> : <ChevronDown size={16} className="text-gray-400"/>}
              </button>
              {expanded === conv._id && (
                <div className="border-t border-gray-100 dark:border-gray-700 p-4 space-y-2 max-h-64 overflow-y-auto bg-gray-50/50 dark:bg-gray-900/30">
                  {conv.messages?.length === 0 ? (
                    <p className="text-sm text-gray-400">No messages.</p>
                  ) : conv.messages?.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] px-3 py-2 rounded-xl text-sm ${
                        msg.role === 'user' ? 'bg-primary text-white' :
                        msg.role === 'assistant' ? 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200' :
                        'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 italic'
                      }`}>
                        <span className="text-xs font-medium opacity-70 block mb-0.5 capitalize">{msg.role}</span>
                        {msg.content}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && meta && (
        <div className="flex justify-between text-sm text-gray-500">
          <span>Page {meta.page} of {meta.totalPages} ({meta.totalDocs} total)</span>
          <div className="flex gap-1">
            <button onClick={() => fetchConversations(page-1)} disabled={!meta.hasPrevPage} className="px-3 py-1 rounded bg-gray-100 disabled:opacity-50">Prev</button>
            <button onClick={() => fetchConversations(page+1)} disabled={!meta.hasNextPage} className="px-3 py-1 rounded bg-gray-100 disabled:opacity-50">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
