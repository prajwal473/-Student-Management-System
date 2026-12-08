import { NavLink } from 'react-router-dom';
import { GraduationCap, LayoutDashboard, Users, X } from 'lucide-react';

const Sidebar = ({ isOpen, onClose }) => (
  <>
    {isOpen && (
      <div
        className="sidebar-overlay"
        onClick={onClose}
        aria-hidden="true"
      />
    )}
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`} aria-label="Primary navigation">
      <div className="sidebar-brand">
        <div className="sidebar-brand-mark">
          <GraduationCap size={22} aria-hidden="true" />
        </div>
        <div>
          <div className="sidebar-brand-title">StudentHub</div>
          <div className="sidebar-brand-sub">Management API</div>
        </div>
        <button
          type="button"
          className="icon-btn sidebar-close-btn"
          onClick={onClose}
          aria-label="Close navigation menu"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="sidebar-nav">
        <NavLink
          to="/dashboard"
          onClick={onClose}
          className={({ isActive }) =>
            `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`
          }
        >
          <LayoutDashboard size={18} aria-hidden="true" />
          <span>Dashboard</span>
        </NavLink>

        <NavLink
          to="/students"
          onClick={onClose}
          className={({ isActive }) =>
            `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`
          }
        >
          <Users size={18} aria-hidden="true" />
          <span>Students</span>
        </NavLink>
      </nav>
    </aside>
  </>
);

export default Sidebar;
