# Admin Dashboard UI Architecture

A scalable, responsive, and beautifully designed Admin UI built on modern frontend practices using **React (Vite)** and **Tailwind CSS**.

---

## 🎨 Design System

The UI closely mimics premium platforms (like Stripe, Vercel, Shopify) using an accessible color palette and highly legible spacing:

- **Colors:**
  - Primary Theme: Indigo/Purple mix (`bg-indigo-600`, `text-indigo-600`)
  - Backgrounds: `bg-gray-50` (Light) / `bg-gray-900` (Dark)
  - Status Indicators: Emerald (Active/Approved), Amber (Pending), Rose (Banned/Rejected)
- **Border Radius:** Premium curved aesthetics with `rounded-2xl` on cards and `rounded-full` on buttons.
- **Shadows:** Soft drop-shadows `shadow-sm` transitioning to `shadow-md` on hover to provide depth without clutter.

---

## 🧩 Component Architecture

```
e:\Admin dashboard\frontend\
├── src/
│   ├── components/
│   │   └── layout/
│   │       ├── AdminLayout.jsx    # Master layout controlling state
│   │       ├── Sidebar.jsx        # Collapsible side navigation
│   │       └── Topbar.jsx         # Header with global search/theme toggle
│   ├── pages/
│   │   ├── Dashboard.jsx          # Overview: Recharts + Stat Cards
│   │   ├── Users.jsx              # Table with avatars, status badges, actions
│   │   ├── Products.jsx           # Toggleable List/Grid view 
│   │   └── Placeholders.jsx       # Fallback for pending pages
│   ├── lib/
│   │   └── utils.js               # `cn` utility (clsx + tailwind-merge)
│   ├── App.jsx                    # React Router configuration
│   └── index.css                  # Global Tailwind CSS & Dark Mode vars
```

---

## ✨ Implemented Features

1. **Responsive App Shell (`AdminLayout.jsx`)**
   - **Sidebar:** Expands (256px) or collapses (80px) smoothly. Icons use tooltips on collapse.
   - **Topbar:** Sticky header with blurred backdrop (`backdrop-blur-md`), dark mode toggle, notification bell, and user avatar.
   
2. **Dynamic Dark Mode**
   - Controlled via the `Sun`/`Moon` toggle in the top bar.
   - Implemented via the `.dark` class on the `<html>` element.
   - Tailwind `dark:` variants ensure high-contrast visibility across tables, backgrounds, and borders.

3. **Dashboard View (`Dashboard.jsx`)**
   - **Stat Cards:** Display summary metrics with trend indicators.
   - **Charts:** Integrated `recharts` for an interactive User Registration line graph and a Product Status pie chart.
   - **Recent Activity:** A clean, bordered data table showing the latest user signups.

4. **User Management (`Users.jsx`)**
   - Fully styled data table with initials-based avatars.
   - Status pills (Active/Inactive/Banned) mapped to specific color themes.
   - Action icon-buttons (View, Ban, Delete) appear on row-hover to reduce visual noise.

5. **Product Management (`Products.jsx`)**
   - Toggle button array switches the view dynamically between a **Data Table** and an **Image Grid**.
   - The grid view features image hover-zoom (`group-hover:scale-105`) with absolute-positioned floating status badges.

---

## 🚀 Running the Frontend

The React frontend runs completely independently from the Express backend API.

1. **Start the Frontend:**
   ```bash
   cd frontend
   npm run dev
   ```

2. **Access the App:**
   Open your browser and navigate to:
   [http://localhost:5173](http://localhost:5173)
