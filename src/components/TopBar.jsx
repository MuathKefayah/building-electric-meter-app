import React from "react";
import { observer } from "mobx-react-lite";
import { store } from "../store";

export const TopBar = observer(function TopBar() {
  const { data, canEdit, isLoading, user } = store;
  return (
    <div className="topbar">
      <div className="brand">
        <div className="bolt">⚡</div>
        <div>
          <input
            key={data.buildingName}
            className="brand-name"
            defaultValue={data.buildingName}
            disabled={!canEdit}
            onBlur={(e) => store.renameBuilding(e.target.value)}
          />
          <div className="brand-sub">
            عداد خدمات مشترك — {data.apartments.length} شقق
          </div>
        </div>
      </div>
      <div className={"modebadge" + (canEdit ? " owner" : "") }>
        {isLoading ? "⏳ جارِ المزامنة" : canEdit ? "🔓 وضع المالك" : "🔒 عرض فقط"}
      </div>
      {user && (
        <button
          className="logout-btn"
          onClick={() => store.logout()}
          title="تسجيل الخروج"
        >
          خروج
        </button>
      )}
    </div>
  );
});
