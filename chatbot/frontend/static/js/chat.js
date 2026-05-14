
const Chat = {
  sessionId: null,
  isLoading: false,
  messageCount: 0,

  async init() {
    // Trang trial (chưa login) -> F5 phải mất hết: luôn tạo session mới, KHÔNG dùng lại từ localStorage
    if (!window.Auth || !Auth.isLoggedIn()) {
      // Tạo session id ngẫu nhiên, KHÔNG lưu vào localStorage
      this.sessionId = 'trial_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
      document.getElementById('sessionInfo').textContent = 'Trial — không lưu';
      return;
    }

    // User đã login: lấy session từ localStorage và restore
    this.sessionId = Utils.getSessionId();
    document.getElementById('sessionInfo').textContent =
      'Phiên: ' + this.sessionId.slice(-8);
    await this._restoreCurrentSession();
  },

  async _restoreCurrentSession() {
    if (!this.sessionId) return;
    if (!window.Auth || !Auth.isLoggedIn()) return;  // trial không restore
    try {
      const res = await fetch('/api/chat/history/' + encodeURIComponent(this.sessionId), {
        headers: Auth.authHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      const history = data.history || [];
      if (!history.length) return;

      document.getElementById('welcomeScreen')?.classList.add('hidden');
      const list = document.getElementById('messagesList');
      list.innerHTML = '';
      history.forEach(m => {
        const role = m.role === 'assistant' ? 'bot' : 'user';
        this._renderHistoricalMessage(role, m.content, m.timestamp);
      });
      this.messageCount = history.length;
    } catch (err) {
      console.warn('Restore session failed:', err);
    }
  },

  async sendMessage(text) {
    if (this.isLoading || !text.trim()) return;

    this.isLoading = true;
    this._setLoading(true);

    const welcome = document.getElementById('welcomeScreen');
    if (welcome) welcome.classList.add('hidden');

    this._appendMessage('user', text);
    this._showTyping(true);

    try {
      const res = await fetch('/api/chat/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(window.Auth ? Auth.authHeaders() : {}),
        },
        body: JSON.stringify({ message: text, session_id: this.sessionId }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();

      this._showTyping(false);

      if (data.session_id && data.session_id !== this.sessionId) {
        this.sessionId = data.session_id;
        Utils.setSessionId(this.sessionId);
      }

      this._appendMessage('bot', data.reply);

      if (data.products && data.products.length > 0) {
        Products.renderPanel(data.products);
        Products.openPanel();
      }

      // Refresh Recents nếu đã đăng nhập (để thấy phiên mới xuất hiện)
      if (window.Recents && window.Auth && Auth.isLoggedIn()) {
        // Delay nhỏ để backend kịp commit
        setTimeout(() => Recents.load(), 200);
      }

    } catch (err) {
      this._showTyping(false);
      this._appendMessage('bot', 'Đã xảy ra lỗi kết nối. Vui lòng thử lại.');
      console.error('Chat error:', err);
    } finally {
      this.isLoading = false;
      this._setLoading(false);
    }
  },

  _appendMessage(role, text) {
    const list = document.getElementById('messagesList');
    const msg = document.createElement('div');
    msg.className = `message ${role}`;
    const initial = role === 'user'
      ? ((window.Auth && Auth.getUser()?.display_name?.charAt(0)?.toUpperCase()) || 'B')
      : '🤖';
    msg.innerHTML = `
      <div class="message-avatar">${initial}</div>
      <div class="message-content">
        <div class="message-bubble">${
          role === 'bot' ? Utils.markdownToHtml(text) : Utils.escapeHtml(text)
        }</div>
        <div class="message-time">${Utils.formatTime(new Date())}</div>
      </div>
    `;
    list.appendChild(msg);
    this._scrollToBottom();
    this.messageCount++;
  },

  _renderHistoricalMessage(role, text, timestamp) {
    const list = document.getElementById('messagesList');
    const msg = document.createElement('div');
    msg.className = `message ${role}`;
    const initial = role === 'user'
      ? ((window.Auth && Auth.getUser()?.display_name?.charAt(0)?.toUpperCase()) || 'B')
      : '🤖';
    const time = timestamp ? Utils.formatTime(timestamp) : '';
    msg.innerHTML = `
      <div class="message-avatar">${initial}</div>
      <div class="message-content">
        <div class="message-bubble">${
          role === 'bot' ? Utils.markdownToHtml(text) : Utils.escapeHtml(text)
        }</div>
        <div class="message-time">${time}</div>
      </div>
    `;
    list.appendChild(msg);
    this._scrollToBottom();
  },

  _showTyping(show) {
    const el = document.getElementById('typingIndicator');
    el.classList.toggle('hidden', !show);
    if (show) this._scrollToBottom();
  },

  _setLoading(loading) {
    const btn = document.getElementById('sendBtn');
    const input = document.getElementById('chatInput');
    btn.disabled = loading || !input.value.trim();
    input.disabled = loading;
  },

  _scrollToBottom() {
    const container = document.getElementById('messagesContainer');
    setTimeout(() => {
      container.scrollTop = container.scrollHeight;
    }, 50);
  },

  newSession() {
    const newId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    this.sessionId = newId;
    Utils.setSessionId(newId);
    document.getElementById('sessionInfo').textContent = 'Phiên: ' + newId.slice(-8);
    document.getElementById('messagesList').innerHTML = '';
    Products.clearPanel?.();
    const welcome = document.getElementById('welcomeScreen');
    if (welcome) welcome.classList.remove('hidden');
    this.messageCount = 0;
    if (window.Recents) Recents.render();
  }
};

window.Chat = Chat;
