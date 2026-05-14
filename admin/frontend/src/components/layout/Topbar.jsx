import React from 'react';
import { Search, Bell, Menu, Sun, Moon, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';

export default function Topbar({ isSidebarOpen, setSidebarOpen, darkMode, setDarkMode }) {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('adminUser') || '{}');
  const userName = user?.profile?.full_name || 'Admin';

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    navigate('/login');
  };

  return (
    <header className={cn(
      "h-16 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 fixed top-0 right-0 z-10 transition-all duration-300 flex items-center justify-between px-6",
      isSidebarOpen ? "left-64" : "left-20"
    )}>
      <div className="flex items-center gap-4 flex-1">
        <button 
          className="md:hidden p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
          onClick={() => setSidebarOpen(true)}
        >
          <Menu size={20} />
        </button>
        
        <div className="relative max-w-md w-full hidden sm:block">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search size={18} className="text-gray-400" />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-3 py-2 border border-gray-200 dark:border-gray-700 rounded-full leading-5 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:bg-white dark:focus:bg-gray-900 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all sm:text-sm"
            placeholder="Search anything..."
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button 
          onClick={() => setDarkMode(!darkMode)}
          className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
          title="Toggle theme"
        >
          {darkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        
        <button className="relative p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors" title="Notifications">
          <Bell size={20} />
          <span className="absolute top-1.5 right-1.5 block h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-gray-900" />
        </button>

        <button 
          onClick={handleLogout}
          className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-full transition-colors"
          title="Logout"
        >
          <LogOut size={20} />
        </button>

        <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-primary to-purple-500 p-0.5 cursor-pointer" title={userName}>
          <img 
            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=random`} 
            alt="Admin" 
            className="h-full w-full rounded-full border-2 border-white dark:border-gray-900 object-cover"
          />
        </div>
      </div>
    </header>
  );
}
