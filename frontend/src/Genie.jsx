import { useEffect, useState, useRef } from "react";
import { Sparkles, X, Copy, Send, Trash2 } from "lucide-react";
import { api, split } from "./api";
export default function Genie({ item, shopping, draft }) {
  const dialog = useRef(),
    scroll = useRef(),
    controller = useRef();
  const [reading, read] = useState(false),
    [visible, show] = useState(false),
    [turns, set] = useState([]),
    [text, type] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [clear, confirm] = useState(false),
    [pending, ask] = useState(""),
    [feedback, say] = useState("");
  useEffect(() => {
    if (!visible) return;
    const d = dialog.current;
    d.showModal();
    read(true);
    say("");
    const c = new AbortController();
    api("assistant", "GET", undefined, c.signal)
      .then((r) => set(r.turns))
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) read(false);
      });
    return () => {
      c.abort();
      controller.current?.abort();
      d.close();
    };
  }, [visible]);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [turns, pending, error]);
  async function send(question) {
    if (!question.trim() || busy || reading) return;
    fail("");
    say("");
    ask(question);
    type("");
    wait(true);
    const c = new AbortController();
    controller.current = c;
    try {
      const body = {
        question,
        ...(draft ? { pantry: split(draft) } : {}),
        ...(item ? (item._id ? { recipeId: item._id } : { draft: item }) : {}),
      };
      const result = await api("assistant", "POST", body, c.signal);
      set((rows) => [...rows, result.turn].slice(-24));
      ask("");
    } catch (e) {
      fail(e.name === "AbortError" ? "Stopped." : e.message);
      type(question);
      ask("");
    } finally {
      wait(false);
    }
  }
  async function erase() {
    try {
      await api("assistant", "DELETE");
      set([]);
      confirm(false);
      fail("");
      say("");
      type("");
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <>
      <button
        aria-label="Ask Genie"
        className={item ? "soft" : "launcher"}
        onClick={() => show(true)}
      >
        <Sparkles />
        Ask Genie
      </button>
      {visible && (
        <dialog
          className="chat"
          aria-label="Genie cooking assistant"
          ref={dialog}
          onCancel={() => show(false)}
        >
          <div className="row">
            <strong>
              <Sparkles /> Genie
            </strong>
            <button
              disabled={busy || reading}
              className="link"
              aria-label="Clear conversation"
              onClick={() => confirm(true)}
            >
              <Trash2 />
            </button>
            <button
              className="link"
              aria-label="Close Genie"
              onClick={() => show(false)}
            >
              <X />
            </button>
          </div>
          {clear && (
            <div>
              Delete this conversation?{" "}
              <button onClick={erase}>Delete chat</button>{" "}
              <button className="soft" onClick={() => confirm(false)}>
                Keep
              </button>
            </div>
          )}
          <small>{item?.title || "Your kitchen"} · AI cooking coach</small>
          <div className="messages" ref={scroll} aria-live="polite">
            {reading && <span>Loading history…</span>}
            {!turns.length && (
              <>
                <h3>What are we cooking?</h3>
                <p>
                  I can use your pantry, preferences and relevant recipes. Check
                  allergens independently. Keep personal details out of chat.
                </p>
              </>
            )}
            {turns.map((t, i) => (
              <section key={i}>
                <div className="question">{t.question}</div>
                <p>{t.answer}</p>
                <button
                  className="link"
                  aria-label="Copy response"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(t.answer);
                      say("Copied");
                    } catch {
                      say("Could not copy");
                    }
                  }}
                >
                  <Copy />
                </button>
                {!!t.items?.length && (
                  <div className="panel">
                    <p>{t.items.join(", ")}</p>
                    <button
                      onClick={async () => {
                        if (await shopping(t.items))
                          say("Shopping list updated");
                        else say("Could not update list");
                      }}
                    >
                      Confirm shopping additions
                    </button>
                  </div>
                )}
              </section>
            ))}
            {busy && (
              <>
                <div className="question">{pending}</div>
                <span className="thinking">Genie is thinking…</span>{" "}
                <button
                  className="link"
                  onClick={() => controller.current?.abort()}
                >
                  Stop
                </button>
              </>
            )}
            {error && (
              <p role="alert">
                {error}{" "}
                {text && (
                  <button className="soft" onClick={() => send(text)}>
                    Retry
                  </button>
                )}
              </p>
            )}
          </div>
          <div role="status">{feedback}</div>
          <div className="suggestions">
            {(item
              ? [
                  "Explain the first step",
                  "How could I add more protein?",
                  "Make a shopping list for this recipe",
                ]
              : [
                  "Suggest meals from my saved recipes",
                  "What can I cook with my pantry?",
                  "How can I use up leftovers?",
                ]
            ).map((q) => (
              <button
                className="chip"
                key={q}
                disabled={busy || reading}
                onClick={() => send(q)}
              >
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <input
              aria-label="Ask a cooking question"
              value={text}
              maxLength={600}
              onChange={(e) => type(e.target.value)}
              placeholder="Ask a cooking question…"
              disabled={busy || reading}
            />
            <button
              aria-label="Send"
              disabled={busy || reading || !text.trim()}
            >
              <Send />
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
