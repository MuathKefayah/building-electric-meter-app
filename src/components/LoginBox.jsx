import React, { useEffect, useState } from "react";
import { observer } from "mobx-react-lite";
import { store } from "../store";

export const LoginBox = observer(function LoginBox() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    function closeOnEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  if (store.user) return null;

  async function submit() {
    setErr("");
    try {
      await store.login(email, password);
      store.showToast("تم تسجيل الدخول");
    } catch (e) {
      setErr("بيانات الدخول غير صحيحة");
    }
  }

  if (!open) {
    return (
      <button
        className="owner-login-link"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        تسجيل دخول المالك
      </button>
    );
  }

  return (
    <div className="login-overlay" onMouseDown={(e) => {
      if (e.target === e.currentTarget) setOpen(false);
    }}>
      <div
        className="card login-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="owner-login-title"
      >
        <div className="login-modal-head">
          <div>
            <div className="card-title" id="owner-login-title">تسجيل دخول المالك</div>
            <div className="login-modal-note">يمكنك المتابعة في وضع العرض فقط دون تسجيل الدخول.</div>
          </div>
          <button
            className="login-close"
            type="button"
            onClick={() => setOpen(false)}
            aria-label="إغلاق نافذة تسجيل الدخول"
          >
            ×
          </button>
        </div>
        <div className="form-row">
          <input
            type="email"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="form-row">
          <input
            type="password"
            placeholder="كلمة المرور"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn btn-primary" onClick={submit}>
          دخول
        </button>
      </div>
    </div>
  );
});
