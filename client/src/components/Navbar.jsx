import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './ui';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <span aria-hidden="true">🐞</span> DevLog
      </Link>
      {user && (
        <div className="nav-user">
          <Avatar name={user.name} />
          <span className="nav-name">{user.name}</span>
          <button type="button" className="btn btn-ghost btn-small" onClick={handleLogout}>
            Log out
          </button>
        </div>
      )}
    </header>
  );
}
