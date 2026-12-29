import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import "./Signup.css";

function Signup() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        try {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();
            if (!response.ok) {
                setError(data.error || "Registration failed.");
                return;
            }

            localStorage.removeItem("user");
            navigate("/");
        } catch {
            setError("Unable to connect. Please try again.");
        }
    };


    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: "50px" }}>
            <h1 style={{ fontSize: "80px", marginBottom: "30px" }}>🧑‍🍳Recipe Genie</h1>
            <br />
            <h2 style={{ fontSize: "34px", marginBottom: "30px" }}>Sign Up</h2>

            {error && (
                <p style={{ color: "red", fontSize: "20px", marginBottom: "15px" }}>
                    {error}
                </p>
            )}

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", width: "800px" }}>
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

                <button type="submit" style={{ width: "200px", padding: "10px", fontSize: "30px", cursor: "pointer" }}>
                    Sign Up
                </button>

                <Link
                    to="/login"
                    style={{
                        marginTop: "15px",
                        textAlign: "center",
                        textDecoration: "none",
                        color: "#2563eb",
                        fontSize: "18px",
                        cursor: "pointer",
                    }}
                >
                    Already have an account? Log in
                </Link>
            </form>
        </div>
    );
}

export default Signup;
