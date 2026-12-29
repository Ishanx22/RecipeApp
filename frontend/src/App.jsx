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
import {
  ChefHat,
  LayoutDashboard,
  ArrowRight,
  Eye,
  EyeOff,
  LogOut,
  BookOpen,
  ShoppingBasket,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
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
function Landing({ user, draft, setDraft }) {
  const nav = useNavigate();
  return (
    <main>
      <section className="hero">
        <div>
          <small className="eyebrow">From pantry to plate</small>
          <h1>
            Good food,
            <br />
            <em>already</em> in
            <br />
            your kitchen.
          </h1>
          <p>
            Turn what you have into a recipe that fits your taste, your time and
            your table.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              nav(user ? "/app" : "/signup");
            }}
          >
            <label>
              What’s in your kitchen?
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={300}
                placeholder="Tomatoes, pasta, basil…"
              />
            </label>
            <button>
              Start cooking <ArrowRight />
            </button>
          </form>
        </div>
        <figure>
          <img
            src="/bowl.webp"
            alt="A colourful grain bowl with herbs and vegetables"
            fetchPriority="high"
          />
          <figcaption>
            <Sparkles /> Made for your pantry
          </figcaption>
        </figure>
      </section>
      <section className="features reveal">
        {[
          [
            Sparkles,
            "Cook with what’s left",
            "Start with a handful of ingredients and get step-by-step instructions.",
          ],
          [
            BookOpen,
            "Keep your favourites",
            "Build a personal cookbook and find the dishes closest to your pantry.",
          ],
          [
            ShoppingBasket,
            "Plan the week",
            "Choose a day for dinner and add missing ingredients to one list.",
          ],
        ].map(([Icon, title, copy]) => (
          <article key={title}>
            <Icon />
            <h3>{title}</h3>
            <p>{copy}</p>
          </article>
        ))}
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
      <img src={signup ? "/salad.webp" : "/pasta.webp"} alt="" />
      <form onSubmit={submit}>
        <small>Your personal cookbook</small>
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
  useEffect(() => {
    const title =
      {
        "/": "Your kitchen companion",
        "/about": "About",
        "/contact": "Contact",
        "/app": "Recipe studio",
        "/recipes": "My library",
        "/plan": "Plan & shop",
        "/profile": "My preferences",
        "/kitchen": "My kitchen",
        "/login": "Log in",
        "/signup": "Sign up",
      }[pathname] || "Shared recipe";
    document.title = title + " · Recipe Genie";
    document.querySelector('meta[name="description"]').content =
      title +
      " | Cook with your pantry, get help from Genie and plan your meals.";
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const c = new AbortController();
    function expired() {
      setUser(null);
      setDraft("");
      if (
        location.pathname !== "/" &&
        !["/login", "/signup", "/about", "/contact"].includes(
          location.pathname,
        ) &&
        !location.pathname.startsWith("/share/")
      )
        notify("Sign in to continue");
    }
    window.addEventListener("expired", expired);
    api("auth/me", "GET", undefined, c.signal)
      .then((r) => setUser(r.user))
      .catch((e) => {
        if (e.name !== "AbortError" && e.status !== 401) fail(true);
      });
    return () => {
      c.abort();
      window.removeEventListener("expired", expired);
    };
  }, []);
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => notify(""), 4000);
      return () => clearTimeout(id);
    }
  }, [toast]);
  async function logout() {
    try {
      await api("auth/logout", "POST");
      setUser(null);
      setDraft("");
    } catch (e) {
      notify(e.message);
    }
  }
  const props = { user, setUser, draft, setDraft, notify, toast };
  const loading = <main className="skeleton" aria-label="Loading" />;
  if (error)
    return (
      <main>
        Unable to check your session. <a href="/">Try again</a>
      </main>
    );
  return (
    <Boundary>
      <header>
        <div className="bar">
          <Link to="/" className="brand">
            <ChefHat />
            Recipe Genie
          </Link>
          <nav>
            {user ? (
              <>
                {[
                  ["/kitchen", "Kitchen", LayoutDashboard],
                  ["/app", "Create", Sparkles],
                  ["/recipes", "Library", BookOpen],
                  ["/plan", "Plan", ShoppingBasket],
                  ["/profile", "Profile", SlidersHorizontal],
                ].map(([url, name, Icon]) => (
                  <NavLink key={url} to={url}>
                    <Icon />
                    {name}
                  </NavLink>
                ))}
                <button aria-label="Log out" className="soft" onClick={logout}>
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
                user ? (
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
        <div>
          <Link className="brand" to="/">
            <ChefHat /> Recipe Genie
          </Link>
          <p>From your pantry to the dinner table.</p>
        </div>
        <div>
          <strong>Explore</strong>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <div>
          <strong>Project</strong>
          <a href="https://github.com/Ishanx22/RecipeApp">GitHub</a>
          <a href="https://github.com/Ishanx22">Ishan Singla</a>
        </div>
      </footer>
      <div className={toast ? "toast" : ""} role="status">
        {toast}
      </div>
    </Boundary>
  );
}
import "./product.css";
