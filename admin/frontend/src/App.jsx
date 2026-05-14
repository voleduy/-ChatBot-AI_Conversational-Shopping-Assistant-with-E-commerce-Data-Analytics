import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AdminLayout from './components/layout/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Users from './pages/Users';
import Products from './pages/Products';
import Categories from './pages/Categories';
import Reviews from './pages/Reviews';
import Notifications from './pages/Notifications';
import Analytics from './pages/Analytics';
import Conversations from './pages/Conversations';
import Clicks from './pages/Clicks';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<AdminLayout />}>
            <Route index           element={<Dashboard />} />
            <Route path="users"         element={<Users />} />
            <Route path="products"      element={<Products />} />
            <Route path="categories"    element={<Categories />} />
            <Route path="reviews"       element={<Reviews />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="analytics"     element={<Analytics />} />
            <Route path="conversations" element={<Conversations />} />
            <Route path="clicks"        element={<Clicks />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
