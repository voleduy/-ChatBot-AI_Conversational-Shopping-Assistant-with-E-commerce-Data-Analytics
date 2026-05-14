import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, Hash, AlertCircle } from 'lucide-react';
import api from '../lib/api';

export default function Analytics() {
  const [keywords, setKeywords]   = useState([]);
  const [searchTrend, setSearchTrend] = useState([]);
  const [userTrend, setUserTrend] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [kwRes, stRes, utRes] = await Promise.all([
          api.get('/search/top-keywords?limit=10'),
          api.get('/search/trends?days=14'),
          api.get('/dashboard/user-trend?days=14'),
        ]);
        setKeywords(Array.isArray(kwRes.data) ? kwRes.data : []);
        setSearchTrend(Array.isArray(stRes.data) ? stRes.data : []);
        setUserTrend(Array.isArray(utRes.data) ? utRes.data : []);
      } catch (err) { setError(err.message); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  if (loading) return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"/></div>;
  if (error) return <div className="p-4 bg-red-50 text-red-600 rounded-lg flex items-center"><AlertCircle className="mr-2"/>{error}</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics &amp; Reports</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">All data aggregated live from MongoDB.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Registration Trend */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center gap-2 mb-4"><TrendingUp size={18} className="text-primary"/><h2 className="font-bold text-gray-900 dark:text-white">User Registrations (14 Days)</h2></div>
          {userTrend.length === 0 ? <p className="text-gray-400 text-sm text-center py-8">No data yet</p> : (
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={userTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0"/>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill:'#64748b'}} dy={8}/>
                  <YAxis axisLine={false} tickLine={false} tick={{fill:'#64748b'}} allowDecimals={false}/>
                  <Tooltip contentStyle={{borderRadius:'0.75rem',border:'none'}}/>
                  <Bar dataKey="users" fill="#4f46e5" radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Search Volume Trend */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center gap-2 mb-4"><TrendingUp size={18} className="text-amber-500"/><h2 className="font-bold text-gray-900 dark:text-white">Search Volume (14 Days)</h2></div>
          {searchTrend.length === 0 ? <p className="text-gray-400 text-sm text-center py-8">No search logs yet</p> : (
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={searchTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0"/>
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill:'#64748b'}} dy={8}/>
                  <YAxis axisLine={false} tickLine={false} tick={{fill:'#64748b'}} allowDecimals={false}/>
                  <Tooltip contentStyle={{borderRadius:'0.75rem',border:'none'}}/>
                  <Bar dataKey="count" fill="#f59e0b" radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top Keywords */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
        <div className="flex items-center gap-2 mb-4"><Hash size={18} className="text-primary"/><h2 className="font-bold text-gray-900 dark:text-white">Top Search Keywords</h2></div>
        {keywords.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-4">No keywords logged yet. Use POST /api/search/log to record searches.</p>
        ) : (
          <div className="space-y-3">
            {keywords.map((kw, i) => (
              <div key={kw.keyword} className="flex items-center gap-3">
                <span className="w-6 text-xs font-bold text-gray-400">#{i+1}</span>
                <span className="flex-1 text-sm font-medium text-gray-900 dark:text-white">{kw.keyword}</span>
                <div className="flex-1 bg-gray-100 dark:bg-gray-700 rounded-full h-2 mx-2">
                  <div className="bg-primary h-2 rounded-full" style={{width:`${Math.min((kw.count / (keywords[0]?.count || 1)) * 100, 100)}%`}}/>
                </div>
                <span className="text-sm font-bold text-gray-600 dark:text-gray-300 w-8 text-right">{kw.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
