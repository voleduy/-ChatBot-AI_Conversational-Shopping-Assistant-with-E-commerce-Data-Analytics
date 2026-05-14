/**
 * Recents: hiển thị danh sách phiên chat của user (giống Recents của Claude).
 * Yêu cầu user đã đăng nhập (Auth.isLoggedIn()).
 */
const Recents = {
  list: [],

  async load() {
    const container = document.getElementById('recentsList');
    const empty = document.getElementById('recentsEmpty');
    if (!container) return;

    if (!Auth.isLoggedIn()) {
      container.innerHTML = '<div class="recents-empty">Đăng nhập để xem các cuộc trò chuyện đã lưu.</div>';
      return;
    }

    try {
      const res = await fetch('/api/chat/sessions', { headers: Auth.authHeaders() });
      const data = await res.json();
      this.list = data.sessions || [];
      this.render();
    } catch (err) {
      console.error('Load recents failed', err);
      container.innerHTML = '<div class="recents-empty">Không tải được danh sách.</div>';
    }
  },

  render() {
    const container = document.getElementById('recentsList');
    if (!container) return;
    if (!this.list.length) {
      container.innerHTML = '<div class="recents-empty">Chưa có cuộc trò chuyện nào.<br>Hãy bắt đầu chat ngay!</div>';
      return;
    }

    const currentSid = Chat?.sessionId;
    container.innerHTML = this.list.map(s => {
      const active = s.session_id === currentSid ? ' active' : '';
      const title = Utils.escapeHtml(s.title || 'Cuộc trò chuyện');
      return `
        <div class="recent-item${active}" data-sid="${s.session_id}" title="${title}">
          <span class="recent-title">${title}</span>
          <button class="recent-delete" data-sid="${s.session_id}" title="Xoá">×</button>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.recent-item').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.classList.contains('recent-delete')) return;
        const sid = el.dataset.sid;
        Recents.openSession(sid);
      });
    });

    container.querySelectorAll('.recent-delete').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const sid = btn.dataset.sid;
        if (!confirm('Xoá cuộc trò chuyện này?')) return;
        await Recents.deleteSession(sid);
      });
    });
  },

  async openSession(sessionId) {
    if (!sessionId) return;
    try {
      const res = await fetch('/api/chat/history/' + encodeURIComponent(sessionId));
      const data = await res.json();
      if (!data.success) return;

      // Cập nhật chat state
      Chat.sessionId = sessionId;
      Utils.setSessionId(sessionId);

      // Reset UI
      document.getElementById('messagesList').innerHTML = '';
      document.getElementById('welcomeScreen')?.classList.add('hidden');
      Products.clearPanel?.();

      // Render lại các message
      (data.history || []).forEach(m => {
        const role = m.role === 'assistant' ? 'bot' : 'user';
        Chat._renderHistoricalMessage(role, m.content, m.timestamp);
      });

      const info = document.getElementById('sessionInfo');
      if (info) info.textContent = 'Phiên: ' + sessionId.slice(-8);

      this.render(); // cập nhật active state
    } catch (err) {
      console.error('Open session error', err);
    }
  },

  async deleteSession(sessionId) {
    try {
      const res = await fetch('/api/chat/sessions/' + encodeURIComponent(sessionId), {
        method: 'DELETE',
        headers: Auth.authHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        this.list = this.list.filter(s => s.session_id !== sessionId);
        // Nếu xoá phiên đang mở thì tạo phiên mới
        if (Chat.sessionId === sessionId) {
          Chat.newSession();
        }
        this.render();
      }
    } catch (err) {
      console.error('Delete session error', err);
    }
  }
};

window.Recents = Recents;
