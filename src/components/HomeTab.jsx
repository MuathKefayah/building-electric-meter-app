import React from "react";
import { observer } from "mobx-react-lite";
import { store, fmt, isOccupied } from "../store";

export const HomeTab = observer(function HomeTab() {
  const { data, canEdit, latest } = store;
  const hasBillable = latest && latest.consumption !== null;

  return (
    <>
      <div className="card">
        <div className="card-title">آخر قراءة مسجّلة</div>
        <div className="meter">
          <div>
            <div className="month">
              {!latest ? (
                "لا توجد قراءات بعد"
              ) : canEdit ? (
                <input
                  className="month-input-dark"
                  defaultValue={latest.r.month}
                  onBlur={(e) => store.editReadingMonth(latest.r.id, e.target.value)}
                />
              ) : (
                latest.r.month
              )}
            </div>
            <div className="val">
              {latest ? fmt(latest.r.reading) : "0.00"}
              <span className="unit">kWh</span>
            </div>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat">
            <div className="label">الاستهلاك هذا الشهر</div>
            <span className="num">
              {hasBillable ? fmt(latest.consumption) + " kWh" : "—"}
            </span>
          </div>
          <div className="stat">
            <div className="label">إجمالي الفاتورة</div>
            <span className="num">{hasBillable ? fmt(latest.total) : "—"}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          نصيب كل شقة
          {hasBillable
            ? ` — ${latest.r.month} (على ${latest.occCount} شقة مسكونة)`
            : ""}
        </div>
        {!hasBillable ? (
          <div className="empty">
            أضف قراءتين على الأقل (قراءة ابتدائية + قراءة شهر) ليظهر نصيب كل شقة.
          </div>
        ) : latest.occCount === 0 ? (
          <div className="empty">
            كل الشقق مؤشّرة كغير مسكونة لهذا الشهر — لا يمكن حساب نصيب.
          </div>
        ) : (
          data.apartments.map((apt, idx) => {
            const occ = isOccupied(latest.r, idx);
            return (
              <div className="apt-row" key={idx}>
                <div className="apt-name-wrap">
                  <div className="apt-name">{apt.name}</div>
                  {canEdit ? (
                    <button
                      className={"occ-toggle" + (occ ? "" : " vacant")}
                      onClick={() => store.toggleOccupied(latest.r.id, idx)}
                    >
                      {occ ? "مسكونة" : "غير مسكونة"}
                    </button>
                  ) : (
                    !occ && <span className="vacant-tag">غير مسكونة</span>
                  )}
                </div>
                <div className="apt-share">
                  {occ ? fmt(latest.share) : "لا يوجد استحقاق"}
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );
});
