import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import api from '../lib/api';

export default function Login() {
  // State Management
  const [emailInputValue, setEmailInputValue] = useState('admin@dashboard.com');
  const [passwordInputValue, setPasswordInputValue] = useState('Admin@12345');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [rememberMeChecked, setRememberMeChecked] = useState(false);
  
  const [loginErrorMessage, setLoginErrorMessage] = useState('');
  const [loginSuccessMessage, setLoginSuccessMessage] = useState('');
  const [isFormSubmitting, setIsFormSubmitting] = useState(false);

  const navigate = useNavigate();

  // Validation Logic
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInputValue);
  const isPasswordValid = passwordInputValue.length >= 8;
  const isFormValid = isEmailValid && isPasswordValid;

  // Clear messages when user types
  useEffect(() => {
    if (loginErrorMessage) setLoginErrorMessage('');
  }, [emailInputValue, passwordInputValue]);

  const handleLoginFormSubmit = async (e) => {
    e.preventDefault();
    
    if (!isFormValid) {
      setLoginErrorMessage('Please provide a valid email and password (min 8 characters).');
      return;
    }

    setLoginErrorMessage('');
    setLoginSuccessMessage('');
    setIsFormSubmitting(true);

    try {
      const response = await api.post('/auth/login', { 
        email: emailInputValue, 
        password: passwordInputValue 
      });
      
      if (response.success) {
        setLoginSuccessMessage('Login successful! Redirecting...');
        
        // Handle Remember Me (e.g., adjusting token expiry or storage method, 
        // here we just use localStorage as standard)
        localStorage.setItem('adminToken', response.data.token);
        localStorage.setItem('adminUser', JSON.stringify(response.data.user));
        
        // Short delay to show success state before redirect
        setTimeout(() => {
          navigate('/');
        }, 800);
      }
    } catch (err) {
      setLoginErrorMessage(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsFormSubmitting(false);
    }
  };

  const togglePasswordVisibility = () => {
    setIsPasswordVisible(!isPasswordVisible);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans transition-colors duration-200">
      
      {/* Header Container */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center shadow-sm">
            <Lock size={24} className="text-primary" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
          Login
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
          Sign in to your admin dashboard
        </p>
      </div>

      {/* Main Form Container */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-gray-800 py-8 px-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)] sm:rounded-2xl sm:px-10 border border-gray-100 dark:border-gray-700/50">
          
          <form className="space-y-6" onSubmit={handleLoginFormSubmit} noValidate>
            
            {/* Email Input Field */}
            <div>
              <label htmlFor="email-input" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                Email Address
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="email-input"
                  type="email"
                  required
                  value={emailInputValue}
                  onChange={(e) => setEmailInputValue(e.target.value)}
                  className={`block w-full pl-11 pr-4 py-2.5 border ${
                    emailInputValue && !isEmailValid 
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' 
                      : 'border-gray-200 dark:border-gray-700 focus:border-primary focus:ring-primary/20'
                  } rounded-xl bg-gray-50/50 dark:bg-gray-900/50 text-gray-900 dark:text-white transition-all sm:text-sm focus:outline-none focus:ring-4`}
                  placeholder="admin@dashboard.com"
                />
              </div>
              {emailInputValue && !isEmailValid && (
                <p className="mt-1.5 text-xs text-red-500">Please enter a valid email format</p>
              )}
            </div>

            {/* Password Input Field */}
            <div>
              <label htmlFor="password-input" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                Password
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="password-input"
                  type={isPasswordVisible ? "text" : "password"}
                  required
                  value={passwordInputValue}
                  onChange={(e) => setPasswordInputValue(e.target.value)}
                  className={`block w-full pl-11 pr-11 py-2.5 border ${
                    passwordInputValue && !isPasswordValid 
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' 
                      : 'border-gray-200 dark:border-gray-700 focus:border-primary focus:ring-primary/20'
                  } rounded-xl bg-gray-50/50 dark:bg-gray-900/50 text-gray-900 dark:text-white transition-all sm:text-sm focus:outline-none focus:ring-4`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={togglePasswordVisibility}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                >
                  {isPasswordVisible ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Options Row (Remember Me & Forgot Password) */}
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me-checkbox"
                  name="remember-me"
                  type="checkbox"
                  checked={rememberMeChecked}
                  onChange={(e) => setRememberMeChecked(e.target.checked)}
                  className="h-4 w-4 text-primary focus:ring-primary border-gray-300 rounded cursor-pointer transition-colors"
                />
                <label htmlFor="remember-me-checkbox" className="ml-2 block text-sm text-gray-700 dark:text-gray-300 cursor-pointer select-none">
                  Remember me
                </label>
              </div>

              <div className="text-sm">
                <a href="#" className="font-semibold text-primary hover:text-primary/80 transition-colors">
                  Forgot password?
                </a>
              </div>
            </div>

            {/* Login Action Button */}
            <button
              type="submit"
              disabled={isFormSubmitting || !isFormValid}
              className={`w-full flex justify-center items-center py-2.5 px-4 rounded-xl text-sm font-semibold text-white shadow-sm transition-all focus:outline-none focus:ring-4 focus:ring-primary/30 bg-primary
                ${isFormSubmitting || !isFormValid 
                  ? 'opacity-50 cursor-not-allowed' 
                  : 'hover:bg-primary/90 hover:shadow-md hover:-translate-y-0.5'
                }`}
            >
              {isFormSubmitting ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Authenticating...
                </>
              ) : (
                'Login'
              )}
            </button>

            {/* Error Message Text */}
            {loginErrorMessage && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl flex items-start gap-3 transition-all animate-in fade-in slide-in-from-top-2 mt-4">
                <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
                <p className="text-sm font-medium text-red-700 dark:text-red-400">
                  {loginErrorMessage}
                </p>
              </div>
            )}

            {/* Success Message Text */}
            {loginSuccessMessage && (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/50 rounded-xl flex items-start gap-3 transition-all animate-in fade-in slide-in-from-top-2 mt-4">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  {loginSuccessMessage}
                </p>
              </div>
            )}
          </form>
          
        </div>
      </div>
    </div>
  );
}
