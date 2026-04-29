import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { ArrowRight, EnvelopeSimple, Lock } from "@phosphor-icons/react";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@nexus.trade");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (!res.ok) setError(res.error);
    else navigate("/");
  };

  return (
    <div className="h-screen w-screen grid grid-cols-1 lg:grid-cols-2 bg-nx-bg overflow-hidden">
      <div className="relative hidden lg:block">
        <img
          src="https://images.unsplash.com/photo-1635519514656-a1e4cd52d0ad?crop=entropy&cs=srgb&fm=jpg&q=85&w=1600"
          alt="Trader"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/65" />
        <div className="absolute inset-0 nx-grid-bg opacity-50" />
        <div className="relative h-full flex flex-col justify-between p-10">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 flex items-center justify-center bg-nx-gold/10 border border-nx-gold/30">
              <span className="text-nx-gold font-display font-black">N</span>
            </div>
            <div>
              <div className="font-display font-black tracking-[0.18em] text-nx-text text-base">NEXUS TRADE</div>
              <div className="nx-mono text-[10px] text-nx-muted tracking-wider">INSTITUTIONAL TERMINAL</div>
            </div>
          </div>
          <div className="max-w-md">
            <h1 className="font-display font-black text-4xl text-nx-text leading-tight tracking-tight">
              Where institutional <span className="text-nx-gold">edge</span> meets retail access.
            </h1>
            <p className="nx-mono text-xs text-nx-muted mt-4 leading-relaxed">
              Real-time order book, GEX strikes, VWAP+volume spike signals, Z-score
              reversion, and a built-in education module for every indicator.
            </p>
            <div className="grid grid-cols-3 gap-2 mt-6">
              {[
                ["28", "Markets"],
                ["6", "Algo Signals"],
                ["100ms", "Latency"],
              ].map(([n, l]) => (
                <div key={l} className="border border-nx-border p-3 bg-nx-panel/40">
                  <div className="font-display text-2xl font-bold text-nx-gold">{n}</div>
                  <div className="nx-mono text-[10px] text-nx-muted tracking-wider uppercase">
                    {l}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="nx-mono text-[10px] text-nx-muted">
            © {new Date().getFullYear()} NEXUS TRADE — DEMO ENV · NOT FINANCIAL ADVICE
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <form
          onSubmit={submit}
          data-testid="login-form"
          className="w-full max-w-sm border border-nx-border bg-nx-panel p-8"
        >
          <div className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted">
            Sign in
          </div>
          <h2 className="font-display font-black text-3xl text-nx-text mt-1 mb-6">
            Open the terminal.
          </h2>

          <label className="nx-mono text-[10px] text-nx-muted tracking-wider uppercase">
            Email
          </label>
          <div className="relative mt-1 mb-4">
            <EnvelopeSimple size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-nx-muted" />
            <input
              data-testid="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full bg-nx-bg border border-nx-border h-9 pl-7 pr-3 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus"
            />
          </div>

          <label className="nx-mono text-[10px] text-nx-muted tracking-wider uppercase">
            Password
          </label>
          <div className="relative mt-1 mb-4">
            <Lock size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-nx-muted" />
            <input
              data-testid="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full bg-nx-bg border border-nx-border h-9 pl-7 pr-3 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus"
            />
          </div>

          {error && (
            <div
              data-testid="login-error"
              className="border border-nx-down/40 bg-nx-down/10 px-2 py-1.5 nx-mono text-[10px] text-nx-down mb-3"
            >
              {error}
            </div>
          )}

          <button
            data-testid="login-submit"
            disabled={loading}
            type="submit"
            className="w-full h-10 bg-nx-gold/10 hover:bg-nx-gold/20 border border-nx-gold/40 text-nx-gold font-display font-bold text-sm tracking-[0.15em] uppercase flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {loading ? "AUTHENTICATING..." : "ENTER TERMINAL"}
            <ArrowRight size={14} />
          </button>

          <div className="text-center mt-4">
            <Link
              to="/register"
              data-testid="register-link"
              className="nx-mono text-[10px] text-nx-muted hover:text-nx-text"
            >
              ¿No tienes cuenta? CREAR CUENTA →
            </Link>
          </div>

          <div className="mt-6 pt-4 border-t border-nx-border">
            <div className="nx-mono text-[10px] text-nx-muted">DEMO CREDENTIALS</div>
            <div className="nx-mono text-[10px] text-nx-text">admin@nexus.trade / admin123</div>
          </div>
        </form>
      </div>
    </div>
  );
}
