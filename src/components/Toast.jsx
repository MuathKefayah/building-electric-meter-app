import React from "react";
import { observer } from "mobx-react-lite";
import { store } from "../store";

export const Toast = observer(function Toast() {
  return (
    <div className={"toast" + (store.toast ? " show" : "")}>{store.toast}</div>
  );
});
