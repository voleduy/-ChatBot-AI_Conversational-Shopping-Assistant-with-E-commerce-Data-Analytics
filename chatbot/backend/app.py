from flask import Flask, render_template, redirect
from flask_cors import CORS
from dotenv import load_dotenv
from api.chat_routes import chat_bp
from api.product_routes import product_bp
from api.analytics_routes import analytics_bp
from api.auth_routes import auth_bp
from api.user_stats_routes import stats_bp
from database.mongo_client import init_db
import os

load_dotenv()


def create_app():
    app = Flask(
        __name__,
        template_folder='../frontend/templates',
        static_folder='../frontend/static',
    )
    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'shopbot-secret-2024')
    # Đổi default DB name sang shopbota (đồng bộ với admin)
    app.config['MONGO_URI'] = os.environ.get(
        'MONGO_URI', 'mongodb://localhost:27017/shopbota'
    )

    # CORS — cho phép cả admin frontend (Vite dev :5173) gọi vào (nếu cần)
    CORS(app, resources={r"/api/*": {"origins": "*"}}, supports_credentials=True)

    init_db(app)

    app.register_blueprint(chat_bp, url_prefix='/api/chat')
    app.register_blueprint(product_bp, url_prefix='/api/products')
    app.register_blueprint(analytics_bp, url_prefix='/api/analytics')
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(stats_bp, url_prefix='/api/user-stats')

    # URL admin dashboard frontend (chạy riêng bằng Vite)
    ADMIN_URL = os.environ.get('ADMIN_URL', 'http://localhost:5173')

    @app.route('/')
    def index():
        """Trang main trial — không yêu cầu đăng nhập."""
        return render_template('index.html')

    @app.route('/login')
    def login_page():
        return render_template('login.html')

    @app.route('/register')
    def register_page():
        return render_template('register.html')

    @app.route('/stats')
    def stats_page():
        """Trang thống kê cá nhân (yêu cầu login user)."""
        return render_template('stats.html')

    @app.route('/admin-redirect')
    def admin_redirect():
        """Redirect admin sang dashboard frontend."""
        return redirect(ADMIN_URL)

    @app.route('/product/<product_id>')
    def product_detail(product_id):
        return render_template('product_detail.html', product_id=product_id)

    @app.route('/analytics')
    def analytics_dashboard():
        # Legacy trang analytics chung — vẫn giữ để tương thích
        return render_template('analytics.html')

    return app


if __name__ == '__main__':
    app = create_app()
    with app.app_context():
        from database.seed_data import seed_database
        seed_database()
    app.run(debug=True, host='0.0.0.0', port=5000)
