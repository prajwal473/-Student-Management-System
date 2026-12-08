import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NotFound = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="auth-page">
      <div className="auth-card not-found-card">
        <h1>404</h1>
        <h2>Page Not Found</h2>
        <p className="muted-text">
          The page you requested does not exist or has been moved.
        </p>
        <Link
          to={isAuthenticated ? '/dashboard' : '/login'}
          className="btn btn--primary"
        >
          <Home size={17} aria-hidden="true" />
          <span>{isAuthenticated ? 'Back to Dashboard' : 'Go to Login'}</span>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
