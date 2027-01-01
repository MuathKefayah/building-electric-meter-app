import React, { useState } from "react";
import { observer } from "mobx-react-lite";
import { store } from "../store";

const MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

// قائمة السنوات ثابتة: من 2026 ولمدة 11 سنة (2026 ... 2036)
const START_YEAR = 2026;
const YEARS_COUNT = 11;

export const ManageTab = observer(function ManageTab() {
  const { data, busy } = store;
  const currentDate = new Date();
  const years = Array.from(
    { length: YEARS_COUNT },
    (_, index) => START_YEAR + index
  );
  const [month, setMonth] = useState(() => MONTHS[currentDate.getMonth()]);
  const [year, setYear] = useState(() => {
    const y = currentDate.getFullYear();
    return String(y >= START_YEAR && y < START_YEAR + YEARS_COUNT ? y : START_YEAR);
  });
  const [reading, setReading] = useState("");
  const [price, setPrice] = useState(() => String(data.pricePerKwh));
  const [occMap, setOccMap] = useState(() =>
    Object.fromEntries(data.apartments.map((_, i) => [i, true]))
  );
  const [err, setErr] = useState("");

  function submit() {
    const e = store.addReading(`${month} ${year}`, reading, occMap, price);
    if (e) {
      setErr(e);
    } else {
      setErr("");
      setReading("");
      setOccMap(Object.fromEntries(data.apartments.map((_, i) => [i, true])));
    }
  }

  return (
    <>
      <div className="card">
        <div className="card-title">إضافة قراءة جديدة</div>
        <div className="reading-form-grid">
          <div className="form-row">
            <label htmlFor="reading-month">الشهر</label>
            <select
              id="reading-month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            >
              {MONTHS.map((monthName) => (
                <option key={monthName} value={monthName}>{monthName}</option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="reading-year">السنة</label>
            <select
              id="reading-year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              {years.map((yearOption) => (
                <option key={yearOption} value={yearOption}>{yearOption}</option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="reading-value">قراءة العداد (kWh)</label>
            <input
              id="reading-value"
              type="number"
              step="0.01"
              placeholder="0.00"
              value={reading}
              onChange={(e) => setReading(e.target.value)}
            />
          </div>
        </div>
        <div className="form-row">
          <label htmlFor="reading-price">سعر الوحدة لهذا الشهر (لكل 1 kWh)</label>
          <input
            id="reading-price"
            type="number"
            step="0.001"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <div className="occ-hint">
            إذا غيّرت السعر هنا يُطبَّق على هذا الشهر وما بعده فقط، والأشهر
            السابقة تبقى بسعرها.
          </div>
        </div>
        <div className="form-row">
          <label>الشقق المسكونة هذا الشهر</label>
          <div className="occ-hint">
            ألغِ التحديد عن أي شقة كانت فارغة هذا الشهر، وستُقسّم الفاتورة على
            الباقي فقط.
          </div>
          <div className="occ-grid">
            {data.apartments.map((a, idx) => (
              <label className="occ-chip" key={idx}>
                <input
                  type="checkbox"
                  checked={!!occMap[idx]}
                  onChange={(e) =>
                    setOccMap({ ...occMap, [idx]: e.target.checked })
                  }
                />
                <span>{a.name}</span>
              </label>
            ))}
          </div>
        </div>
        {err && <div className="err">{err}</div>}
        <button className="btn btn-primary" disabled={busy} onClick={submit}>
          {busy ? "جارِ الحفظ…" : "حفظ القراءة"}
        </button>
      </div>

      <div className="card">
        <div className="card-title">الإعدادات</div>
        <div className="form-row">
          <label>أسماء الشقق</label>
          {data.apartments.map((a, idx) => (
            <div className="settings-item" key={idx}>
              <span className="idx">{idx + 1}</span>
              <input
                type="text"
                defaultValue={a.name}
                onBlur={(e) => store.renameApartment(idx, e.target.value)}
              />
            </div>
          ))}
        </div>
        <div className="danger-zone">
          <div className="card-title" style={{ color: "var(--red)" }}>
            منطقة خطرة
          </div>
          <button className="btn btn-danger" onClick={() => store.resetAllData()}>
            🗑️ مسح جميع البيانات نهائيًا
          </button>
        </div>
      </div>
    </>
  );
});
