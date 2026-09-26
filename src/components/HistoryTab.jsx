import React, { useState } from "react";
import { observer } from "mobx-react-lite";
import { store, fmt, isOccupied } from "../store";
import { ConfirmDialog } from "./ConfirmDialog";

export const HistoryTab = observer(function HistoryTab() {
  const { data, canEdit, historyRows } = store;
  const [paymentDialog, setPaymentDialog] = useState(null);

  function confirmPaymentAction() {
    if (!paymentDialog) return;
    if (paymentDialog.type === "mark") {
      store.addMonthlyPaymentRecord(paymentDialog.aptIdx, paymentDialog.readingId);
    } else {
      store.undoMonthlyPaymentRecord(paymentDialog.aptIdx, paymentDialog.readingId);
    }
    setPaymentDialog(null);
  }

  return (
    <>
      <div className="card">
        <div className="card-title">السجل الشهري ({historyRows.length})</div>
        {!historyRows.length ? (
          <div className="empty">لا يوجد سجل بعد.</div>
        ) : (
          historyRows.map(({ r, consumption, total, share, occCount, i }) => (
          <div className="hist-item" key={r.id}>
            <div className="hist-head">
              <span className="m">
                {canEdit ? (
                  <input
                    className="month-input-light"
                    defaultValue={r.month}
                    onBlur={(e) => store.editReadingMonth(r.id, e.target.value)}
                  />
                ) : (
                  r.month
                )}
              </span>
              <span className="badge">{occCount} شقة مسكونة</span>
            </div>
            <div className="hist-nums">
              <span>
                القراءة: <b>{fmt(r.reading)}</b>
              </span>
              <span>
                الاستهلاك: <b>{fmt(consumption)}</b>
              </span>
              <span>
                الفاتورة: <b>{fmt(total)}</b>
              </span>
              <span>
                نصيب الشقة: <b>{occCount > 0 ? fmt(share) : "—"}</b>
              </span>
            </div>
            <div className="hist-apts">
              {data.apartments.map((apt, idx) => {
                const occ = isOccupied(r, idx);
                const monthlyPayment = occ && share !== null
                  ? store.computeMonthlyPayment(idx, r.id, share)
                  : null;
                return (
                  <div className="hist-apt hist-apt-payment" key={idx}>
                    <div className="hist-apt-details">
                      <strong>{apt.name}</strong>
                      {occ ? (
                        <span className={"payment-status" + (monthlyPayment?.isPaid ? " paid" : " due")}>
                          {monthlyPayment?.isPaid
                            ? `مدفوع — ${fmt(share)}`
                            : monthlyPayment?.paid > 0
                              ? `مدفوع ${fmt(monthlyPayment.paid)} — متبقٍ ${fmt(monthlyPayment.remaining)} من ${fmt(share)}`
                              : `غير مسدد — متبقٍ ${fmt(monthlyPayment?.remaining ?? share)}`}
                        </span>
                      ) : (
                        <span className="payment-status vacant-status">غير مسكونة — لا يوجد استحقاق</span>
                      )}
                    </div>
                    <div className="hist-apt-actions">
                      {canEdit && occ && monthlyPayment && !monthlyPayment.isPaid && (
                        <button
                          className="payment-mark-btn"
                          disabled={store.busy}
                          onClick={() => {
                            setPaymentDialog({
                              type: "mark",
                              aptIdx: idx,
                              readingId: r.id,
                              apartment: apt.name,
                              month: r.month,
                              amount: monthlyPayment.remaining,
                            });
                          }}
                        >
                          تسجيل السداد
                        </button>
                      )}
                      {canEdit && occ && monthlyPayment?.isPaid && monthlyPayment.assignedPaid > 0 && (
                        <button
                          className="payment-undo-btn"
                          disabled={store.busy}
                          onClick={() => setPaymentDialog({
                            type: "undo",
                            aptIdx: idx,
                            readingId: r.id,
                            apartment: apt.name,
                            month: r.month,
                            amount: monthlyPayment.paid,
                          })}
                        >
                          التراجع عن السداد
                        </button>
                      )}
                      {canEdit && (
                        <button
                          className={"occ-toggle" + (occ ? "" : " vacant")}
                          onClick={() => store.toggleOccupied(r.id, idx)}
                          title={occ ? "تحديد الشقة كغير مسكونة" : "تحديد الشقة كمسكونة"}
                        >
                          {occ ? "إخلاء" : "إسكان"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {canEdit && i === 0 && (
              <div className="foot-note">
                تُخصم الدفعات المسجلة من تبويب الأرصدة تلقائيًا من أقدم شهر مستحق أولًا، ثم الأشهر التالية.
              </div>
            )}
          </div>
          ))
        )}
      </div>
      <ConfirmDialog
        open={!!paymentDialog}
        title={paymentDialog?.type === "undo" ? "التراجع عن السداد" : "تأكيد تسجيل السداد"}
        message={paymentDialog?.type === "undo"
          ? "سيُعاد المبلغ إلى المستحقات ويُحدّث الرصيد تلقائيًا."
          : "سيُسجّل المبلغ كدفعة لهذه الشقة عن الشهر المحدد."}
        details={paymentDialog && (
          <>
            <span>{paymentDialog.apartment}</span>
            <strong>{fmt(paymentDialog.amount)}</strong>
            <span>{paymentDialog.month}</span>
          </>
        )}
        confirmText={paymentDialog?.type === "undo" ? "نعم، تراجع" : "تأكيد السداد"}
        tone={paymentDialog?.type === "undo" ? "danger" : "primary"}
        onConfirm={confirmPaymentAction}
        onCancel={() => setPaymentDialog(null)}
        busy={store.busy}
      />
    </>
  );
});
