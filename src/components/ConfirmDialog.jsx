import React, { useEffect } from "react";

export function ConfirmDialog({
  open,
  title,
  message,
  details,
  confirmText = "تأكيد",
  cancelText = "إلغاء",
  tone = "primary",
  onConfirm,
  onCancel,
  busy = false,
}) {
  useEffect(() => {
    if (!open) return undefined;

    function closeOnEscape(event) {
      if (event.key === "Escape" && !busy) onCancel();
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="confirm-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <section
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
      >
        <div className={`confirm-dialog-icon ${tone}`} aria-hidden="true">
          {tone === "danger" ? "!" : "✓"}
        </div>
        <h2 id="confirm-dialog-title">{title}</h2>
        <p id="confirm-dialog-message">{message}</p>
        {details && <div className="confirm-dialog-details">{details}</div>}
        <div className="confirm-dialog-actions">
          <button
            className="confirm-cancel-btn"
            type="button"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelText}
          </button>
          <button
            className={`confirm-accept-btn ${tone}`}
            type="button"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "جارِ الحفظ…" : confirmText}
          </button>
        </div>
      </section>
    </div>
  );
}
