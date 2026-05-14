import React, { useState, useEffect, useCallback } from 'react';
import { LayoutGrid, List, CheckCircle2, XCircle, MoreHorizontal, AlertCircle, Search } from 'lucide-react';
import { cn } from '../lib/utils';
import api from '../lib/api';

export default function Products() {
  const [view, setView]         = useState('list');
  const [products, setProducts] = useState([]);
  const [meta, setMeta]         = useState(null);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [search, setSearch]     = useState('');
  const [filter, setFilter]     = useState(''); // approval_status filter

  const fetchProducts = useCallback(async (pageToFetch = 1, searchTerm = search, statusFilter = filter) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: pageToFetch, limit: 12 });
      if (searchTerm)  params.set('search', searchTerm);
      if (statusFilter) params.set('approval_status', statusFilter);

      const response = await api.get(`/products?${params.toString()}`);
      // The API returns { success, data, meta }
      setProducts(Array.isArray(response.data) ? response.data : []);
      setMeta(response.meta || null);
      setPage(pageToFetch);
    } catch (err) {
      setError(err.message || 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    fetchProducts(1);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** 
   * Approve or reject using separate DB-backed endpoints.
   * Bug fix: was calling /approve with body {status} — correct is two separate PATCH routes.
   */
  const handleApproval = async (productId, action) => {
    try {
      await api.patch(`/products/${productId}/${action}`);
      // Optimistically update local state from DB-confirmed response
      const newStatus = action === 'approve' ? 'approved' : 'rejected';
      setProducts(prev => prev.map(p => p._id === productId ? { ...p, approval_status: newStatus } : p));
    } catch (err) {
      alert(err.message || `Failed to ${action} product`);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchProducts(1, search, filter);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Products</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Review and manage platform products.</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-lg">
            <button
              onClick={() => setView('list')}
              className={cn('p-1.5 rounded-md transition-all', view === 'list' ? 'bg-white dark:bg-gray-700 shadow-sm text-primary' : 'text-gray-500')}
            >
              <List size={18} />
            </button>
            <button
              onClick={() => setView('grid')}
              className={cn('p-1.5 rounded-md transition-all', view === 'grid' ? 'bg-white dark:bg-gray-700 shadow-sm text-primary' : 'text-gray-500')}
            >
              <LayoutGrid size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar — server-side */}
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="Search products by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>
        <select
          value={filter}
          onChange={(e) => { setFilter(e.target.value); fetchProducts(1, search, e.target.value); }}
          className="px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <button type="submit" className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors shadow-sm font-medium">
          Search
        </button>
      </form>

      {error && <div className="p-4 bg-red-50 text-red-600 rounded-lg flex items-center"><AlertCircle className="mr-2" />{error}</div>}

      {loading ? (
        <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
      ) : view === 'list' ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="overflow-x-auto min-h-[400px]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Product</th>
                  <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Category</th>
                  <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Price</th>
                  <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Status</th>
                  <th className="px-6 py-4 text-sm font-semibold text-gray-600 dark:text-gray-300 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {products.length > 0 ? products.map((p) => (
                  <tr key={p._id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400">
                          <LayoutGrid size={24} />
                        </div>
                        <span className="font-medium text-gray-900 dark:text-white">{p.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{p.category?.name || 'Uncategorized'}</td>
                    <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">${p.price}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border capitalize',
                        p.approval_status === 'approved' && 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
                        p.approval_status === 'pending'  && 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20',
                        p.approval_status === 'rejected' && 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20'
                      )}>
                        {p.approval_status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {p.approval_status === 'pending' && (
                          <>
                            <button onClick={() => handleApproval(p._id, 'approve')} className="text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1.5 rounded-md" title="Approve"><CheckCircle2 size={18} /></button>
                            <button onClick={() => handleApproval(p._id, 'reject')}  className="text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 p-1.5 rounded-md" title="Reject"><XCircle size={18} /></button>
                          </>
                        )}
                        <button className="text-gray-400 hover:text-gray-600 p-1.5 rounded-md"><MoreHorizontal size={18} /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="5" className="px-6 py-4 text-center text-gray-500">No products found.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {meta && (
            <div className="p-4 border-t border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500 dark:text-gray-400">
              <span>Showing page {meta.page} of {meta.totalPages} ({meta.totalDocs} total entries)</span>
              <div className="flex gap-1">
                <button onClick={() => fetchProducts(page - 1)} disabled={!meta.hasPrevPage} className="px-3 py-1 rounded bg-gray-100 dark:bg-gray-800 disabled:opacity-50 hover:bg-gray-200 dark:hover:bg-gray-700">Prev</button>
                <span className="px-3 py-1 font-medium">{page}</span>
                <button onClick={() => fetchProducts(page + 1)} disabled={!meta.hasNextPage} className="px-3 py-1 rounded bg-gray-100 dark:bg-gray-800 disabled:opacity-50 hover:bg-gray-200 dark:hover:bg-gray-700">Next</button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Grid view */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.length > 0 ? products.map((p) => (
              <div key={p._id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden group hover:shadow-md transition-shadow">
                <div className="aspect-[4/3] w-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center relative overflow-hidden">
                  <LayoutGrid size={48} className="text-gray-300 dark:text-gray-600 group-hover:scale-110 transition-transform duration-500" />
                  <span className={cn(
                    'absolute top-3 right-3 px-2 py-1 rounded-full text-xs font-medium shadow-sm backdrop-blur-md bg-white/90 dark:bg-gray-900/90 capitalize',
                    p.approval_status === 'approved' && 'text-emerald-600 dark:text-emerald-400',
                    p.approval_status === 'pending'  && 'text-amber-600 dark:text-amber-400',
                    p.approval_status === 'rejected' && 'text-rose-600 dark:text-rose-400'
                  )}>
                    {p.approval_status}
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-xs font-medium text-primary mb-1">{p.category?.name || 'Uncategorized'}</p>
                  <h3 className="font-bold text-gray-900 dark:text-white truncate">{p.name}</h3>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-lg font-bold text-gray-900 dark:text-white">${p.price}</span>
                    <button className="text-gray-400 hover:text-primary"><MoreHorizontal size={20} /></button>
                  </div>
                  {p.approval_status === 'pending' && (
                    <div className="mt-4 flex gap-2 pt-4 border-t border-gray-100 dark:border-gray-700">
                      <button onClick={() => handleApproval(p._id, 'approve')} className="flex-1 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg transition-colors">Approve</button>
                      <button onClick={() => handleApproval(p._id, 'reject')}  className="flex-1 py-1.5 text-xs font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg transition-colors">Reject</button>
                    </div>
                  )}
                </div>
              </div>
            )) : (
              <div className="col-span-full py-12 text-center text-gray-500">No products found.</div>
            )}
          </div>
          {meta && (
            <div className="flex justify-center gap-2 mt-8">
              <button onClick={() => fetchProducts(page - 1)} disabled={!meta.hasPrevPage} className="px-4 py-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm disabled:opacity-50">Previous</button>
              <button onClick={() => fetchProducts(page + 1)} disabled={!meta.hasNextPage} className="px-4 py-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm disabled:opacity-50">Next Page</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
