import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "Login failed.");
        return;
      }

      localStorage.removeItem("user");
      navigate("/");
    } catch {
      setMessage("Unable to connect. Please try again.");
    }
  };



  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        marginTop: "50px",
      }}
    >
      <h1 style={{ fontSize: "80px", marginBottom: "30px" }}>🧑‍🍳Recipe Genie</h1>
      <h2 style={{ fontSize: "34px", marginBottom: "30px" }}>Login</h2>

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", width: "800px" }}
      >
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          style={{ padding: "10px", marginBottom: "25px", fontSize: "30px" }}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={{ padding: "10px", marginBottom: "25px", fontSize: "30px" }}
        />

        <button 
        type="submit" 
        style={{ width:"200px",padding: "10px", fontSize: "30px", cursor: "pointer"}}>
        LogIn
        </button>

        {message && (
          <p
            style={{
              marginTop: "15px",
              color: "red",
              textAlign: "center",
            }}
          >
            {message}
          </p>
        )}

        <Link
          to="/signup"
          style={{
            marginTop: "15px",
            textAlign: "center",
            textDecoration: "none",
            color: "#2563eb",
            fontSize: "18px",
            cursor: "pointer",
          }}
        >
          Don’t have an account? Sign up
        </Link>
      </form>
    </div>
  );
}

export default Login;
