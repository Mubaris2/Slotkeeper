import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <strong>SlotKeeper</strong>
      {user ? (
        <>
          <NavLink to="/">Book</NavLink>
          <NavLink to="/my">My bookings</NavLink>
          {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
          <span className="spacer" />
          <span>{user.name}</span>
          <button onClick={handleLogout}>Logout</button>
        </>
      ) : (
        <>
          <span className="spacer" />
          <NavLink to="/login">Login</NavLink>
          <NavLink to="/register">Register</NavLink>
        </>
      )}
    </nav>
  );
}