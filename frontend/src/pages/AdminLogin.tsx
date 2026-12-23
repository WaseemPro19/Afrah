// صفحة تسجيل الدخول وبعد نجاح الدخول بنوجّه الأدمن أو مدير القاعة للوحة التحكم والعميل لصفحة حسابه
import { tr } from "../prefs/i18n";
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import LoadingSpinner from "../components/LoadingSpinner";
import { errMsg } from "../api/client";
import { useNavigate } from "react-router-dom";
import "../styles/AdminLogin.css";
export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const navigate = useNavigate();
  const { login } = useAuth();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const u = await login(email, password);
      navigate(u.role === "CUSTOMER" ? "/account" : "/admin");
    } catch (err) {
      const m = errMsg(err);
      setError(
        m === "حدث خطأ غير متوقع" ? tr("البريد أو كلمة المرور غير صحيحة") : m,
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-root">
      <div className="login-bg">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
      </div>

      <div className="login-card">
        <div className="login-icon-wrap">
          <img
            className="hb-logo hb-logo--login"
            src="/afrah-logo.svg"
            alt="Afrah"
            width="200"
            height="129"
          />
        </div>

        <h1 className="login-title">{tr("لوحة التحكم")}</h1>
        <p className="login-subtitle">{tr("أدخل بياناتك للمتابعة")}</p>

        <form className="login-form" onSubmit={handleLogin}>
          <div className="field-group">
            <label className="field-label">{tr("البريد الإلكتروني")}</label>
            <div className="field-wrap">
              <span className="field-icon">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <rect x="2" y="4" width="20" height="16" rx="3" />
                  <path d="m2 7 10 7 10-7" />
                </svg>
              </span>
              <input
                className="field-input"
                type="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                dir="ltr"
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">{tr("كلمة المرور")}</label>
            <div className="field-wrap">
              <span className="field-icon">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <input
                className="field-input"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                dir="ltr"
              />
              <button
                type="button"
                className="toggle-pass"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
              >
                {showPassword ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="error-box">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {error}
            </div>
          )}

          <button className="login-btn" type="submit" disabled={loading}>
            {loading ? (
              <LoadingSpinner variant="inline" size="sm" />
            ) : (
              <>
                <span>{tr("تسجيل الدخول")}</span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M15 3h6v6M10 14L21 3M21 3H15M10 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14" />
                </svg>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
