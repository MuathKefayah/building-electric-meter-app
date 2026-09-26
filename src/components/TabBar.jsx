import React from "react";
import { observer } from "mobx-react-lite";
import { store } from "../store";

const TABS = [
  { id: "home", icon: "🏠", label: "الرئيسية" },
  { id: "balances", icon: "💰", label: "الأرصدة" },
  { id: "history", icon: "🧾", label: "السجل" },
];

export const TabBar = observer(function TabBar() {
  const tabs = store.canEdit
    ? [...TABS, { id: "manage", icon: "⚙️", label: "الإدارة" }]
    : TABS;

  return (
    <div className="tabbar">
      {tabs.map((t) => (
        <button
          key={t.id}
          className={"tab-btn" + (store.tab === t.id ? " active" : "")}
          onClick={() => store.setTab(t.id)}
        >
          <span className="icon">{t.icon}</span>
          <span>{t.label}</span>
        </button>
      ))}
    </div>
  );
});
