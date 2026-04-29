import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { ArrowRight } from "@phosphor-icons/react";

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await register(email, password, name);
    setLoading(false);
    if (!res.ok) setError(res.error);
    else navigate("/");
  };

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-nx-bg p-6 overflow-auto nx-scroll">
      <form
        onSubmit={submit}
        data-testid="register-form"
        className="w-full max-w-sm border border-nx-border bg-nx-panel p-8"
      >
        <div className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted">
          Create account
        </div>
        <h2 className="font-display font-black text-3xl text-nx-text mt-1 mb-6">
          Join the floor.
        </h2>

        <label className="nx-mono text-[10px] text-nx-muted tracking-wider uppercase">Name</label>
        <input
          data-testid="register-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full bg-nx-bg border border-nx-border h-9 px-3 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus mt-1 mb-4"
        />

        <label className="nx-mono text-[10px] text-nx-muted tracking-wider uppercase">Email</label>
        <input
          data-testid="register-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full bg-nx-bg border border-nx-border h-9 px-3 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus mt-1 mb-4"
        />

        <label className="nx-mono text-[10px] text-nx-muted tracking-wider uppercase">
          Password (min 6)
        </label>
        <input
          data-testid="register-password"
          type="password"
          minLength={6}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-nx-bg border border-nx-border h-9 px-3 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus mt-1 mb-4"
        />

        {error && (
          <div
            data-testid="register-error"
            className="border border-nx-down/40 bg-nx-down/10 px-2 py-1.5 nx-mono text-[10px] text-nx-down mb-3"
          >
            {error}
          </div>
        )}

        <button
          data-testid="register-submit"
          disabled={loading}
          type="submit"
          className="w-full h-10 bg-nx-gold/10 hover:bg-nx-gold/20 border border-nx-gold/40 text-nx-gold font-display font-bold text-sm tracking-[0.15em] uppercase flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? "CREATING..." : "CREATE ACCOUNT"} <ArrowRight size={14} />
        </button>

        <div className="text-center mt-4">
          <Link
            data-testid="login-link"
            to="/login"
            className="nx-mono text-[10px] text-nx-muted hover:text-nx-text"
          >
            ¿Ya tienes cuenta? INICIAR SESIÓN →
          </Link>
        </div>
      </form>
    </div>
  );
}
