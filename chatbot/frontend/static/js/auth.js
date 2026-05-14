/**
 * Auth module: lưu trữ token + user trong localStorage,
 * cung cấp header Authorization cho các request,
 * render trạng thái đăng nhập trong sidebar.
 */
const Auth = {
  TOKEN_KEY: 'shopbot_token',
  USER_KEY: 'shopbot_user',

  getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  },

  getUser() {
    try {
      const raw = localStorage.getItem(this.USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },

  isLoggedIn() {
    return !!this.getToken() && !!this.getUser();
  },

  saveSession(token, user) {
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  },

  logout() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    // Xoá session_id để bắt đầu phiên mới khi đăng nhập lại
    localStorage.removeItem('shopbot_session_id');
    window.location.href = '/';
  },

  authHeaders() {
    const t = this.getToken();
    return t ? { 'Authorization': 'Bearer ' + t } : {};
  },

  /** Render trạng thái user trong sidebar và phân quyền UI */
  renderUserBox() {
    const userBox = document.getElementById('userBox');
    const authButtons = document.getElementById('authButtons');
    const recentsSection = document.getElementById('recentsSection');
    const statsNavItem = document.getElementById('navStats');
    const user = this.getUser();

    if (user) {
      authButtons?.classList.add('hidden');
      userBox?.classList.remove('hidden');
      recentsSection?.classList.remove('hidden');
      statsNavItem?.classList.remove('hidden');

      const av = document.getElementById('userAvatar');
      const name = document.getElementById('userName');
      const sub = document.getElementById('userSub');
      const displayName = user.display_name || user.email || 'User';
      const initial = displayName.trim().charAt(0).toUpperCase();
      if (av) av.textContent = initial;
      if (name) name.textContent = displayName;
      if (sub) sub.textContent = user.email || '';

      // Nếu admin lỡ vào trang user -> đề nghị redirect
      if (user.role === 'admin') {
        const adminBanner = document.getElementById('adminBanner');
        if (adminBanner) adminBanner.classList.remove('hidden');
      }
    } else {
      authButtons?.classList.remove('hidden');
      userBox?.classList.add('hidden');
      recentsSection?.classList.add('hidden');
      statsNavItem?.classList.add('hidden');
    }
  },

  /** Yêu cầu login để gọi tiếp một hành động — redirect đến /login nếu chưa */
  requireLogin() {
    if (!this.isLoggedIn()) {
      window.location.href = '/login';
      return false;
    }
    return true;
  }
};

window.Auth = Auth;
