import React, { useState } from "react";
import { observer } from "mobx-react-lite";
import { store, fmt } from "../store";
import { ConfirmDialog } from "./ConfirmDialog";

export const BalancesTab = observer(function BalancesTab() {
  const { data, canEdit } = store;
  const [aptIdx, setAptIdx] = useState(0);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [paymentDialog, setPaymentDialog] = useState(null);

  function submit() {
    const v = parseFloat(amount);
    if (!Number.isFinite(v) || v <= 0) {
      setErr("أدخل مبلغًا صحيحًا أكبر من صفر");
      return;
    }

    setErr("");
    setPaymentDialog({
      aptIdx,
      apartment: data.apartments[aptIdx]?.name || `شقة ${aptIdx + 1}`,
      amount: v,
      note: note.trim(),
    });
  }

  function confirmSubmit() {
    if (!paymentDialog) return;
    const e = store.addPaymentRecord(
      paymentDialog.aptIdx,
      paymentDialog.amount,
      paymentDialog.note
    );
    if (e) {
      setErr(e);
    } else {
      setErr("");
      setAmount("");
      setNote("");
      setPaymentDialog(null);
    }
  }

  return (
    <>
      <div className="card">
        <div className="card-title">الأرصدة — كم متبقٍ على كل شقة</div>
        {data.apartments.map((apt, idx) => {
          const t = store.computeApartmentTotals(idx);
          let text, color;
          if (Math.abs(t.balance) < 0.005) {
            text = "مسدد بالكامل";
            color = "var(--green)";
          } else if (t.balance > 0) {
            text = "متبقٍ عليه: " + fmt(t.balance);
            color = "var(--red)";
          } else {
            text = "مسدد بالكامل، وله رصيد دائن: " + fmt(-t.balance);
            color = "var(--green)";
          }
          return (
            <div className="apt-row" key={idx}>
              <div className="apt-name">{apt.name}</div>
              <div style={{ color, fontWeight: 600, fontSize: 13 }}>{text}</div>
            </div>
          );
        })}
        <div className="foot-note">
          إجمالي المستحق منذ البداية مقارنة بإجمالي ما تم استلامه فعليًا من كل
          شقة. «مسدد بالكامل، وله رصيد دائن» يعني أن الشقة دفعت أكثر مما عليها ويُخصم تلقائيًا
          من مستحقات الأشهر القادمة.
        </div>
      </div>

      {canEdit && (
        <div className="card">
          <div className="card-title">تسجيل دفعة مستلمة</div>
          <div className="form-row">
            <label>الشقة</label>
            <select value={aptIdx} onChange={(e) => setAptIdx(Number(e.target.value))}>
              {data.apartments.map((a, idx) => (
                <option value={idx} key={idx}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="two-col">
            <div className="form-row">
              <label>المبلغ المستلم</label>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="form-row">
              <label>ملاحظة (اختياري)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثال: دفعة نقدية"
              />
            </div>
          </div>
          {err && <div className="err">{err}</div>}
          <button className="btn btn-primary" onClick={submit}>
            مراجعة الدفعة
          </button>
        </div>
      )}

      <div className="card">
        <details>
          <summary>سجل الدفعات المستلمة</summary>
          {data.apartments.map((apt, idx) => {
            const records = (data.paymentRecords[idx] || []).slice().reverse();
            return (
              <div key={idx} style={{ marginTop: 10 }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>
                  {apt.name}
                </div>
                {!records.length ? (
                  <div className="empty" style={{ padding: "4px 0" }}>
                    لا توجد دفعات مسجلة.
                  </div>
                ) : (
                  records.map((rec) => (
                    <div className="hist-apt" key={rec.id}>
                      <span>
                        {fmt(rec.amount)}
                        {rec.note ? " — " + rec.note : ""}
                      </span>
                      {canEdit && (
                        <button
                          className="occ-toggle"
                          onClick={() => store.deletePaymentRecord(idx, rec.id)}
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </details>
      </div>
      <ConfirmDialog
        open={!!paymentDialog}
        title="تأكيد تسجيل الدفعة"
        message="راجع تفاصيل المبلغ قبل تسجيله في رصيد الشقة. سيُخصم تلقائيًا من أقدم المستحقات أولًا."
        details={paymentDialog && (
          <>
            <span>{paymentDialog.apartment}</span>
            <strong>{fmt(paymentDialog.amount)}</strong>
            <span>{paymentDialog.note || "بدون ملاحظة"}</span>
          </>
        )}
        confirmText="تأكيد وتسجيل الدفعة"
        onConfirm={confirmSubmit}
        onCancel={() => setPaymentDialog(null)}
        busy={store.busy}
      />
    </>
  );
});
