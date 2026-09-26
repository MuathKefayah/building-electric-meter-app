import React from "react";
import { observer } from "mobx-react-lite";
import { store } from "./store";
import { TopBar } from "./components/TopBar";
import { LoginBox } from "./components/LoginBox";
import { TabBar } from "./components/TabBar";
import { Toast } from "./components/Toast";
import { HomeTab } from "./components/HomeTab";
import { BalancesTab } from "./components/BalancesTab";
import { HistoryTab } from "./components/HistoryTab";
import { ManageTab } from "./components/ManageTab";
import "./styles.css";

// The shell observes startup/sync state and the selected tab. Each tab
// component subscribes to only the store fields it actually reads.
export default observer(function App() {
  return (
    <div className="app">
      <TopBar />
      <LoginBox />
      {store.isLoading && !store.loadError && (
        <div className="sync-alert" role="status">
          <span className="sync-dot" aria-hidden="true" />
          <span>
            {store.dataReady
              ? "جارِ التحقق من وجود تحديثات…"
              : "جارِ الاتصال بقاعدة البيانات؛ البيانات المعروضة مؤقتة حتى اكتمال المزامنة."}
          </span>
        </div>
      )}
      {store.loadError && (
        <div className="connection-alert" role="alert">
          <span>{store.loadError}</span>
          <button onClick={() => store.retryLoading()}>إعادة المحاولة</button>
        </div>
      )}

      <main className={`content content-${store.tab}`}>
        {store.tab === "home" && <HomeTab />}
        {store.tab === "balances" && <BalancesTab />}
        {store.tab === "history" && <HistoryTab />}
        {store.tab === "manage" && store.canEdit && <ManageTab />}
      </main>

      <Toast />
      <TabBar />
    </div>
  );
});
