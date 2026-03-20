import { NavLink } from 'react-router-dom';

function Navbar() {
  return (
    <nav className="navbar">
      <NavLink to="/" className="navbar-brand">
        <div className="logo-icon">⚡</div>
        FlowEngine
      </NavLink>
      <div className="navbar-links">
        <NavLink to="/workflows" className={({ isActive }) => isActive ? 'active' : ''}>
          Workflows
        </NavLink>
        <NavLink to="/audit" className={({ isActive }) => isActive ? 'active' : ''}>
          Audit Log
        </NavLink>
      </div>
    </nav>
  );
}

export default Navbar;
