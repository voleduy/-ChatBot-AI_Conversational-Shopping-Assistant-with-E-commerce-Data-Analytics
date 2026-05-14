import React, { useState, useEffect } from 'react';
import { MousePointerClick, AlertCircle, ExternalLink, TrendingUp } from 'lucide-react';
import api from '../lib/api';

const PLATFORM_COLORS = {
  shopee: 'bg-orange-100 text-orange-700',
  tiki:   'bg-blue-100 text-blue-700',
  lazada: 'bg-amber-100 text-amber-700',
};

const fmtPrice = (n) =>
  n ? new Intl.NumberFormat('vi-VN').format(n) + 'đ' : '';

const fmtDate = (d) => {
  if (!d) return '';
  try { return new Date(d).toLocaleString('vi-VN'); } catch { return d; }
};

export default function Clicks() {
  const [summary, setSummary]   = useState(null);
  const [logs, setLogs]         = useState([]);
  const [meta, setMeta]         = useState(null);
  const [page, setPage]         = useState(1);
  const [filterPlat, setFilterPlat] = useState('');
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  const fetchData = async (p = 1, platform = filterPlat) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: p, limit: 20 });
      if (platform) params.append('platform', platform);

      const [sumRes, listRes] = await Promise.all([
        api.get('/clicklogs/summary'),
        api.get(`/clicklogs?${params.toString()}`),
      ]);
      setSummary(sumRes.data);
      setLogs(Array.isArray(listRes.data) ? listRes.data : []);
      setMeta(listRes.meta || null);
      setPage(p);
    } catch (err) {
      setError(err.message || 'Failed to load click logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(1, ''); }, []);

  const onFilterChange = (plat) => {
    setFilterPlat(plat);
    fetchData(1, plat);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Product Clicks</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
          Lượt click sản phẩm từ chatbot (read-only — chatbot ghi, admin xem).
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-600 rounded-lg flex items-center">
          <AlertCircle className="mr-2" />{error}
        </div>
      )}

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card label="Tổng clicks"     value={summary.totals?.total_clicks ?? 0} />
          <Card label="7 ngày qua"       value={summary.totals?.clicks_7d ?? 0} />
          <Card label="Sản phẩm khác nhau" value={summary.totals?.unique_products ?? 0} />
        </div>
      )}

      {/* Top products + Top users */}
      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Section title="Top 10 sản phẩm được click">
            {summary.top_products?.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">Chưa có dữ liệu</p>
            ) : (
              <div className="space-y-2">
                {summary.top_products?.map((p) => (
                  <div key={p._id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center text-xs text-gray-400 flex-shrink-0">
                      {p.image ? <img src={p.image} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} /> : 'IMG'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{p.name || p._id}</p>
                      <p className="text-xs text-gray-500">{fmtPrice(p.price)} • {p.platform?.toUpperCase()}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">{p.count}</span>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title="Top 10 user click nhiều nhất">
            {summary.top_users?.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">Chưa có dữ liệu</p>
            ) : (
              <div className="space-y-2">
                {summary.top_users?.map((u) => (
                  <div key={u._id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-indigo-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                      {(u.full_name || u.email || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{u.full_name || '(no name)'}</p>
                      <p className="text-xs text-gray-500 truncate">{u.email}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">{u.count}</span>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      )}

      {/* Platform breakdown */}
      {summary?.by_platform?.length > 0 && (
        <Section title="Phân bố theo nền tảng">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onFilterChange('')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                !filterPlat ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Tất cả
            </button>
            {summary.by_platform.map((p) => (
              <button
                key={p.platform}
                onClick={() => onFilterChange(p.platform)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  filterPlat === p.platform
                    ? 'bg-primary text-white'
                    : (PLATFORM_COLORS[p.platform] || 'bg-gray-100 text-gray-700') + ' hover:opacity-80'
                }`}
              >
                {p.platform?.toUpperCase()} ({p.count})
              </button>
            ))}
          </div>
        </Section>
      )}

      {/* Detail list */}
      <Section title="Chi tiết click logs">
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 text-gray-500 text-sm">Không có click log nào.</div>
        ) : (
          <div className="overflow-x-auto -mx-5">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-2.5">Sản phẩm</th>
                  <th className="px-5 py-2.5">Nền tảng</th>
                  <th className="px-5 py-2.5">User</th>
                  <th className="px-5 py-2.5">Thời gian</th>
                  <th className="px-5 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {logs.map((log) => {
                  const p = log.product_snapshot || {};
                  const u = log.user_id;
                  const userLabel = typeof u === 'object' && u
                    ? (u.email || u.profile?.full_name || '(unknown)')
                    : (u || 'Anonymous');
                  return (
                    <tr key={log._id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded bg-gray-100 dark:bg-gray-800 overflow-hidden flex-shrink-0 flex items-center justify-center text-xs text-gray-400">
                            {p.image ? <img src={p.image} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} /> : 'IMG'}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-gray-900 dark:text-white truncate max-w-xs">{p.name || log.product_id}</p>
                            <p className="text-xs text-gray-500">{fmtPrice(p.price)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${PLATFORM_COLORS[p.platform] || 'bg-gray-100 text-gray-700'}`}>
                          {p.platform?.toUpperCase() || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-700 dark:text-gray-300">{userLabel}</td>
                      <td className="px-5 py-3 text-gray-500 text-xs">{fmtDate(log.timestamp)}</td>
                      <td className="px-5 py-3">
                        {p.url && (
                          <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1 text-xs">
                            Mở <ExternalLink size={12} />
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && meta && (
          <div className="flex justify-between items-center text-sm text-gray-500 mt-4">
            <span>Page {meta.page} of {meta.totalPages} ({meta.totalDocs} total)</span>
            <div className="flex gap-1">
              <button
                onClick={() => fetchData(page - 1)}
                disabled={!meta.hasPrevPage}
                className="px-3 py-1 rounded bg-gray-100 disabled:opacity-50 hover:bg-gray-200"
              >Prev</button>
              <button
                onClick={() => fetchData(page + 1)}
                disabled={!meta.hasNextPage}
                className="px-3 py-1 rounded bg-gray-100 disabled:opacity-50 hover:bg-gray-200"
              >Next</button>
            </div>
          </div>
        )}
      </Section>
    </div>
  );
}

function Card({ label, value }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-primary/10">
          <MousePointerClick size={18} className="text-primary" />
        </div>
        <div>
          <p className="text-xs text-gray-500 uppercase font-medium">{label}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-5">
      <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
        <TrendingUp size={16} className="text-primary" />
        {title}
      </h2>
      {children}
    </div>
  );
}
