import { Component, lazy, Suspense, useState, useEffect } from "react";
import {
  Link,
  NavLink,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LogOut } from "lucide-react";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/fraunces/latin-500.css";
import "./index.css";
import { api } from "./api";
const Info = lazy(() => import("./Info"));
const Kitchen = lazy(() => import("./Kitchen"));
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main>
        Something went wrong. <a href="/">Reload Recipe Genie</a>
      </main>
    ) : (
      this.props.children
    );
  }
}
function Brand() {
  return (
    <Link to="/" className="brand">
      <img src="/genie.svg" alt="" />
      Recipe Genie
    </Link>
  );
}
function Landing({ user, draft, setDraft }) {
  const nav = useNavigate();
  return (
    <main className="landing">
      <section className="hero">
        <div className="intro">
          <h1>
            What’s in
            <br />
            your <em>fridge?</em>
          </h1>
          <p>
            Tell us what you have. Get a recipe that fits your taste, your time
            and the people at your table.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              nav(user ? "/app" : "/signup");
            }}
          >
            <label>
              Start with a few ingredients
              <input
                value={draft}
                maxLength={300}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Eggs, tomatoes, garlic…"
              />
            </label>
            <button>
              Create my recipe <ArrowRight />
            </button>
          </form>
        </div>
        <figure>
          <img
            src="/dishes/eggs.webp"
            fetchPriority="high"
            alt="Skillet eggs in a rich tomato sauce with toast"
          />
          <figcaption>Skillet eggs with tomatoes</figcaption>
          <img className="tomato" src="/tomato.svg" alt="" />
        </figure>
      </section>
      <section className="example reveal">
        <div>
          <img className="portrait" src="/genie.svg" alt="" />
          <h2>Meet Genie.</h2>
          <p>
            Your cooking companion knows the recipe you’re reading. Ask about a
            step, a swap or a different way to cook it.
          </p>
        </div>
        <div className="sample">
          <b>Eggs + tomatoes + garlic → Skillet eggs</b>
          <blockquote>“How do I keep the yolks soft?”</blockquote>
          <p>
            Make a shallow well for each egg. Cover the pan, then check often.
            Take it off the heat when the whites set and the yolks still wobble.
          </p>
        </div>
      </section>
    </main>
  );
}
function Auth({ signup, setUser }) {
  const [show, toggle] = useState(false),
    [error, fail] = useState(""),
    [busy, set] = useState(false);
  const nav = useNavigate();
  async function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    if (new TextEncoder().encode(body.password).length > 72)
      return fail("Use a password of at most 72 bytes.");
    set(true);
    try {
      setUser(
        (await api(signup ? "auth/register" : "auth/login", "POST", body)).user,
      );
      nav("/app");
    } catch (err) {
      fail(err.message);
    } finally {
      set(false);
    }
  }
  return (
    <main className="auth">
      <img src={signup ? "/salad.webp" : "/dishes/hero.webp"} alt="" />
      <form onSubmit={submit}>
        <h2>{signup ? "Create an account" : "Welcome back"}</h2>
        <label>
          Username
          <input
            name="username"
            autoComplete="username"
            pattern="[a-zA-Z0-9_]{3,32}"
            required
          />
        </label>
        <span>3–32 letters, numbers or underscores</span>
        <label>
          Password
          <div className="row">
            <input
              name="password"
              type={show ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              required
              minLength={signup ? 10 : 1}
            />
            <button
              type="button"
              className="soft"
              aria-label={show ? "Hide password" : "Show password"}
              onClick={() => toggle(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </label>
        {signup && <span>At least 10 characters, up to 72 bytes</span>}
        <p role="alert">{error}</p>
        <button disabled={busy}>
          {busy ? "Please wait…" : signup ? "Sign up" : "Log in"} <ArrowRight />
        </button>
        <p>
          {signup ? "Already registered?" : "New here?"}{" "}
          <Link to={signup ? "/login" : "/signup"}>
            {signup ? "Log in" : "Create an account"}
          </Link>
        </p>
      </form>
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(),
    [draft, setDraft] = useState(""),
    [toast, notify] = useState(""),
    [error, fail] = useState(false);
  const { pathname } = useLocation();
  const nav = useNavigate();
  useEffect(() => {
    const title =
      {
        "/": "Cook with what you have",
        "/about": "About",
        "/contact": "Contact",
        "/app": "Create Recipe",
        "/recipes": "Saved Recipes",
        "/profile": "Profile",
        "/login": "Log in",
        "/signup": "Sign up",
      }[pathname] || "Shared recipe";
    document.title = title + " · Recipe Genie";
    document.querySelector('meta[name="description"]').content =
      title +
      " | Turn ingredients into personal recipes and ask Genie as you cook.";
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const c = new AbortController();
    function expired() {
      setUser(null);
      setDraft("");
      notify("Please sign in again.");
    }
    window.addEventListener("expired", expired);
    api("auth/me?optional=1", "GET", undefined, c.signal)
      .then((r) => setUser(r.user))
      .catch((e) => {
        if (!c.signal.aborted && e.status !== 401) fail(true);
      });
    return () => {
      c.abort();
      window.removeEventListener("expired", expired);
    };
  }, []);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notify(""), 3600);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  async function logout() {
    try {
      await api("auth/logout", "POST");
      setUser(null);
      setDraft("");
      nav("/login");
    } catch (e) {
      notify(e.message);
    }
  }
  const props = { user, setUser, draft, setDraft, notify, toast };
  const loading = <main className="skeleton" aria-label="Loading" />;
  if (error)
    return (
      <main>
        We couldn’t open your cookbook. <a href="/">Try again</a>
      </main>
    );
  return (
    <Boundary>
      <header>
        <div className="bar">
          <Brand />
          <nav aria-label="Main">
            {user ? (
              <>
                <NavLink to="/app">Create Recipe</NavLink>
                <NavLink to="/recipes">Saved Recipes</NavLink>
                <NavLink to="/profile">Profile</NavLink>
                <button aria-label="Log out" className="plain" onClick={logout}>
                  <LogOut />
                </button>
              </>
            ) : (
              <>
                <NavLink className="wide" to="/about">
                  About
                </NavLink>
                <NavLink className="wide" to="/contact">
                  Contact
                </NavLink>
                <Link to="/login">Log in</Link>
                <Link className="btn" to="/signup">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <Suspense fallback={loading}>
        <Routes>
          <Route path="/" element={<Landing {...props} />} />
          {["login", "signup"].map((path) => (
            <Route
              key={path}
              path={"/" + path}
              element={
                user === undefined ? (
                  loading
                ) : user ? (
                  <Navigate to="/app" replace />
                ) : (
                  <Auth
                    key={path}
                    signup={path === "signup"}
                    setUser={setUser}
                  />
                )
              }
            />
          ))}
          <Route path="/about" element={<Info page="about" />} />
          <Route path="/contact" element={<Info page="contact" />} />
          <Route path="/share/:token" element={<Info page="share" />} />
          <Route
            path="*"
            element={
              user === undefined ? (
                loading
              ) : user ? (
                <Kitchen key={pathname + user.id} {...props} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </Suspense>
      <footer>
        <Brand />
        <Link to="/about">About</Link>
        <Link to="/contact">Contact</Link>
        <a href="https://github.com/Ishanx22/RecipeGenie">GitHub ↗</a>
      </footer>
      <div className={toast ? "toast" : ""} role="status">
        {toast}
      </div>
    </Boundary>
  );
}
