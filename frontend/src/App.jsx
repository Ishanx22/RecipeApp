import { Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

import Landing from "./pages/Landing";
import About from './pages/About';
import Contact from './pages/Contact';
import Home from './pages/Home';
import Signup from './pages/Signup';
import Login from './pages/Login';
import SavedRecipes from './pages/SavedRecipes';

import Aurora from "./components/Aurora";

// ProtectedRoute component
function ProtectedRoute({ children }) {
  const user = localStorage.getItem("user");
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function App() {
  return (
    <>
      <Aurora
        colorStops={["#3d27ff", "#7bff67", "#3d27ff"]}
        blend={0.5}
        amplitude={1.0}
        speed={0.5}
      />

      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        
        {/* All other routes are protected */}
        <Route path="/" element={
          <ProtectedRoute>
            <Landing />
          </ProtectedRoute>
        } />
        <Route path="/app" element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        } />
        <Route path="/about" element={
          <ProtectedRoute>
            <About />
          </ProtectedRoute>
        } />
        <Route path="/contact" element={
          <ProtectedRoute>
            <Contact />
          </ProtectedRoute>
        } />
        <Route path="/recipes" element={
          <ProtectedRoute>
            <SavedRecipes />
          </ProtectedRoute>
        } />
      </Routes>
    </>
  );
}

export default App;
