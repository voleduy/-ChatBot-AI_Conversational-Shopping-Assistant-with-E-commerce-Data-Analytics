import React, { useState, useEffect } from 'react';
import { Star, Trash2, AlertCircle } from 'lucide-react';
import api from '../lib/api';

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [meta, setMeta]       = useState(null);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const fetchReviews = async (p = 1) => {
    setLoading(true);
    try {
      const res = await api.get(`/reviews?page=${p}&limit=10`);
      setReviews(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta || null);
      setPage(p);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchReviews(1); }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this review?')) return;
    try {
      await api.delete(`/reviews/${id}`);
      fetchReviews(page);
    } catch (err) { alert(err.message); }
  };

  const StarRating = ({ rating }) => (
    <div className="flex gap-0.5">
      {[1,2,3,4,5].map(i => <Star key={i} size={14} className={i <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}/>)}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Review Moderation</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">All reviews fetched live from the database.</p>
      </div>

      {error && <div className="p-4 bg-red-50 text-red-600 rounded-lg flex items-center"><AlertCircle className="mr-2"/>{error}</div>}

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"/></div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 dark:bg-gray-900/50">
                <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">User</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Product</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Rating</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Comment</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Date</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {reviews.length > 0 ? reviews.map(r => (
                <tr key={r._id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors group">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">{r.user_id?.profile?.full_name || r.user_id?.email || 'Unknown'}</td>
                  <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">{r.product_id?.name || '—'}</td>
                  <td className="px-6 py-4"><StarRating rating={r.rating}/></td>
                  <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 max-w-xs truncate">{r.comment || '—'}</td>
                  <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => handleDelete(r._id)} className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
                      <Trash2 size={16}/>
                    </button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan="6" className="px-6 py-8 text-center text-gray-500">No reviews in the database.</td></tr>
              )}
            </tbody>
          </table>
        )}
        {!loading && meta && (
          <div className="p-4 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-sm text-gray-500">
            <span>Page {meta.page} of {meta.totalPages} ({meta.totalDocs} total)</span>
            <div className="flex gap-1">
              <button onClick={() => fetchReviews(page-1)} disabled={!meta.hasPrevPage} className="px-3 py-1 rounded bg-gray-100 disabled:opacity-50">Prev</button>
              <button onClick={() => fetchReviews(page+1)} disabled={!meta.hasNextPage} className="px-3 py-1 rounded bg-gray-100 disabled:opacity-50">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
