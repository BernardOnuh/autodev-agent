"use client";
import { useState } from "react";

export default function Home() {
  const [task, setTask] = useState("");
  const [loading, setLoading] = useState(false);
  const [steps, setSteps] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function runAgent() {
    if (!task.trim()) return;
    setLoading(true);
    setSteps([]);
    setResult(null);
    setError(null);

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.error);
      } else {
        setSteps(data.steps || []);
        setResult(data);
      }
    } catch (e) {
      setError(String(e));
    }
    setLoading(false);
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0f0f1a", color: "#fff", fontFamily: "Inter, sans-serif" }}>

      <nav style={{ borderBottom: "1px solid #1e1e2e", padding: "1rem 2rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: 28, height: 28, background: "#6366f1", borderRadius: 6 }}></div>
          <span style={{ fontWeight: 600, fontSize: 16 }}>AutoDev Agent</span>
        </div>
        <span style={{ fontSize: 12, color: "#555", fontFamily: "monospace" }}>Powered by Kite AI chain</span>
      </nav>

      <div style={{ maxWidth: 800, margin: "0 auto", padding: "4rem 2rem" }}>

        <div style={{ textAlign: "center", marginBottom: "3rem" }}>
          <h1 style={{ fontSize: "2.5rem", fontWeight: 700, marginBottom: "1rem", background: "linear-gradient(135deg, #6366f1, #a78bfa)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            Autonomous AI Agent
          </h1>
          <p style={{ color: "#888", fontSize: "1.1rem", maxWidth: 500, margin: "0 auto" }}>
            Give it a task. It plans, pays for tools, builds, and records every action on Kite chain.
          </p>
        </div>

        <div style={{ background: "#1a1a2e", border: "1px solid #2a2a3e", borderRadius: 12, padding: "1.5rem", marginBottom: "2rem" }}>
          <div style={{ marginBottom: "1rem" }}>
            <label style={{ fontSize: 13, color: "#888", display: "block", marginBottom: 8 }}>What do you want to build?</label>
            <textarea
              value={task}
              onChange={e => setTask(e.target.value)}
              placeholder='e.g. "build a landing page for a coffee shop called Brew and Co"'
              rows={3}
              style={{ width: "100%", background: "#0f0f1a", border: "1px solid #2a2a3e", borderRadius: 8, padding: "0.75rem 1rem", color: "#fff", fontSize: 14, resize: "vertical", outline: "none", boxSizing: "border-box" }}
            />
          </div>
          <button
            onClick={runAgent}
            disabled={loading || !task.trim()}
            style={{ background: loading ? "#333" : "#6366f1", color: "#fff", border: "none", borderRadius: 8, padding: "0.75rem 2rem", fontSize: 14, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", width: "100%" }}
          >
            {loading ? "Agent running..." : "Run Agent"}
          </button>
        </div>

        {loading && (
          <div style={{ background: "#1a1a2e", border: "1px solid #2a2a3e", borderRadius: 12, padding: "1.5rem", marginBottom: "2rem" }}>
            <p style={{ fontSize: 13, color: "#6366f1", marginBottom: "1rem", fontWeight: 600 }}>Agent activity</p>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 8, height: 8, background: "#6366f1", borderRadius: "50%", animation: "pulse 1s infinite" }}></div>
              <span style={{ color: "#888", fontSize: 13 }}>Processing your task...</span>
            </div>
          </div>
        )}

        {error && (
          <div style={{ background: "#1a0a0a", border: "1px solid #3e1a1a", borderRadius: 12, padding: "1.5rem", marginBottom: "2rem" }}>
            <p style={{ color: "#f87171", fontSize: 13 }}>{error}</p>
          </div>
        )}

        {result && (
          <>
            <div style={{ background: "#1a1a2e", border: "1px solid #2a2a3e", borderRadius: 12, padding: "1.5rem", marginBottom: "2rem" }}>
              <p style={{ fontSize: 13, color: "#6366f1", marginBottom: "1rem", fontWeight: 600 }}>Agent run summary</p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: "1.5rem" }}>
                <div style={{ background: "#0f0f1a", borderRadius: 8, padding: "0.75rem 1rem" }}>
                  <p style={{ fontSize: 11, color: "#555", margin: "0 0 4px" }}>Run ID</p>
                  <p style={{ fontSize: 12, color: "#ccc", margin: 0, fontFamily: "monospace" }}>{result.runId}</p>
                </div>
                <div style={{ background: "#0f0f1a", borderRadius: 8, padding: "0.75rem 1rem" }}>
                  <p style={{ fontSize: 11, color: "#555", margin: "0 0 4px" }}>Payments made</p>
                  <p style={{ fontSize: 12, color: "#ccc", margin: 0 }}>{result.payments.length} transactions</p>
                </div>
                <div style={{ background: "#0f0f1a", borderRadius: 8, padding: "0.75rem 1rem", gridColumn: "1 / -1" }}>
                  <p style={{ fontSize: 11, color: "#555", margin: "0 0 4px" }}>Attestation hash</p>
                  <p style={{ fontSize: 11, color: "#a78bfa", margin: 0, fontFamily: "monospace", wordBreak: "break-all" }}>{result.attestationHash}</p>
                </div>
                <div style={{ background: "#0f0f1a", borderRadius: 8, padding: "0.75rem 1rem", gridColumn: "1 / -1" }}>
                  <p style={{ fontSize: 11, color: "#555", margin: "0 0 4px" }}>Attestation tx (Kite chain)</p>
                  <p style={{ fontSize: 11, color: "#a78bfa", margin: 0, fontFamily: "monospace", wordBreak: "break-all" }}>{result.attestationTx}</p>
                </div>
              </div>

              <p style={{ fontSize: 13, color: "#888", marginBottom: "0.75rem", fontWeight: 600 }}>Payment log</p>
              {result.payments.map((p, i) => (
                <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "0.5rem 0", borderBottom: "1px solid #1e1e2e", fontSize: 12 }}>
                  <span style={{ color: "#6366f1", minWidth: 120 }}>{p.api}</span>
                  <span style={{ color: "#888", minWidth: 80 }}>{p.amount}</span>
                  <span style={{ color: "#555", fontFamily: "monospace", fontSize: 11, overflow: "hidden", textOverflow: "ellipsis" }}>{p.txHash}</span>
                </div>
              ))}
            </div>

            <div style={{ background: "#1a1a2e", border: "1px solid #2a2a3e", borderRadius: 12, overflow: "hidden", marginBottom: "2rem" }}>
              <div style={{ padding: "1rem 1.5rem", borderBottom: "1px solid #2a2a3e", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <p style={{ fontSize: 13, color: "#6366f1", fontWeight: 600, margin: 0 }}>Generated output</p>
                <button
                  onClick={() => {
                    const blob = new Blob([result.html], { type: "text/html" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "output.html";
                    a.click();
                  }}
                  style={{ background: "transparent", border: "1px solid #2a2a3e", color: "#888", borderRadius: 6, padding: "4px 12px", fontSize: 12, cursor: "pointer" }}
                >
                  Download HTML
                </button>
              </div>
              <iframe
                srcDoc={result.html}
                style={{ width: "100%", height: 500, border: "none" }}
                title="Agent output"
              />
            </div>
          </>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        textarea::placeholder { color: #444; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
      `}</style>
    </main>
  );
}
