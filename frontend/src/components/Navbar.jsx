import { LogOut, Menu, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Navbar = ({ title, onToggleSidebar }) => {
  const { user, logout } = useAuth();

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn mobile-menu-btn"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation menu"
        >
          <Menu size={20} />
        </button>
        <h1 className="topbar-title">{title}</h1>
      </div>

      <div className="topbar-right">
        {user && (
          <div className="user-pill" title={user.email}>
            <UserIcon size={16} aria-hidden="true" />
            <div className="user-pill-text">
              <span className="user-pill-name">{user.name || 'Admin'}</span>
              <span className="user-pill-email">{user.email}</span>
            </div>
          </div>
        )}
        <button type="button" className="btn btn--secondary btn--sm" onClick={logout}>
          <LogOut size={16} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;
