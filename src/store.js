import { makeAutoObservable, runInAction, toJS } from "mobx";
import { doc, getDocFromServer, onSnapshot, setDoc } from "firebase/firestore";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { db, auth, BUILDING_DOC_PATH, firebaseConfig } from "./firebase";

const N_APTS_DEFAULT = 6;
const LOCAL_DATA_KEY = `building-meter:${firebaseConfig.projectId}:${BUILDING_DOC_PATH.join("/")}:v1`;

function readLocalData() {
  try {
    const cached = JSON.parse(localStorage.getItem(LOCAL_DATA_KEY));
    const data = cached?.data;
    if (
      cached?.version === 1 &&
      data &&
      typeof data.buildingName === "string" &&
      Array.isArray(data.apartments) &&
      Array.isArray(data.readings)
    ) {
      return data;
    }
  } catch {
    // Local storage may be unavailable or contain an incomplete cache.
  }
  return null;
}

function writeLocalData(data) {
  try {
    localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify({ version: 1, data }));
  } catch {
    // Firestore remains the source of truth if local storage is full or blocked.
  }
}

function clearLocalData() {
  try {
    localStorage.removeItem(LOCAL_DATA_KEY);
  } catch {
    // Ignore storage restrictions; the server snapshot will still load.
  }
}

export function defaultData() {
  return {
    buildingName: "اسم العمارة",
    apartments: Array.from({ length: N_APTS_DEFAULT }, (_, i) => ({
      name: `شقة ${i + 1}`,
    })),
    pricePerKwh: 0,
    readings: [],
    paymentRecords: {},
  };
}

export function fmt(n) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return Number(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// سعر الوحدة المعتمد لقراءة معيّنة: السعر المحفوظ معها، وإلا السعر العام.
export function readingPrice(reading, fallback) {
  const p = Number(reading && reading.price);
  return reading && reading.price !== undefined && reading.price !== null && Number.isFinite(p)
    ? p
    : Number(fallback) || 0;
}

export function isOccupied(reading, idx) {
  return !(reading.occupied && reading.occupied[idx] === false);
}

/**
 * Everything below mutates `this.data` IN PLACE rather than replacing it with
 * a new object. That's what lets MobX give fine-grained re-renders: an
 * `observer()` component only re-renders when a field it actually *read*
 * during its last render changes - not whenever *any* part of the store
 * changes. Replacing `this.data` wholesale (as a plain React useState version
 * would) loses that: every observer that touches `data` anywhere re-renders
 * on every edit, no matter how small.
 */
class BuildingStore {
  data = defaultData();
  user = null;
  tab = "home";
  busy = false;
  toast = "";
  loadError = "";
  isLoading = true;
  dataReady = false;
  documentMissing = false;
  initialWriteInProgress = false;
  firestoreUnsubscribe = null;
  syncTimeout = null;

  constructor() {
    makeAutoObservable(this, {
      docRef: false,
      firestoreUnsubscribe: false,
      syncTimeout: false,
    });
    const cachedData = readLocalData();
    this.data = cachedData || defaultData();
    this.dataReady = !!cachedData;
    this.docRef = doc(db, ...BUILDING_DOC_PATH);
    this._initFirestore();
    this._initAuth();
  }

  _initFirestore() {
    this.firestoreUnsubscribe?.();
    clearTimeout(this.syncTimeout);
    this.loadError = "";
    this.isLoading = true;
    this.syncTimeout = setTimeout(() => {
      runInAction(() => {
        if (!this.isLoading) return;
        this.isLoading = false;
        this.loadError =
          "انتهت مهلة الاتصال بقاعدة البيانات. تحقق من اتصال الإنترنت وإعدادات Firebase ثم أعد المحاولة.";
      });
    }, 12000);

    getDocFromServer(this.docRef)
      .then((snap) => {
        clearTimeout(this.syncTimeout);
        if (snap.exists()) {
          const data = snap.data();
          runInAction(() => {
            this.data = data;
            this.dataReady = true;
            this.isLoading = false;
            this.documentMissing = false;
            this.loadError = "";
          });
          writeLocalData(data);
        } else {
          runInAction(() => {
            this.data = defaultData();
            this.dataReady = true;
            this.isLoading = false;
            this.documentMissing = true;
            this.loadError = "";
          });
          clearLocalData();
          if (auth.currentUser) this._createInitialDocument();
        }

        this._listenForFirestoreUpdates();
      })
      .catch((error) => {
        clearTimeout(this.syncTimeout);
        runInAction(() => {
          this.loadError = this._friendlyLoadError(error);
          this.isLoading = false;
        });
        this._listenForFirestoreUpdates();
      });
  }

  _listenForFirestoreUpdates() {
    this.firestoreUnsubscribe?.();
    this.firestoreUnsubscribe = onSnapshot(
      this.docRef,
      (snap) => {
        if (snap.metadata.fromCache) return;

        if (snap.exists()) {
          const data = snap.data();
          runInAction(() => {
            this.data = data;
            this.dataReady = true;
            this.isLoading = false;
            this.documentMissing = false;
            this.loadError = "";
          });
          writeLocalData(data);
          return;
        }

        runInAction(() => {
          this.documentMissing = true;
          this.data = defaultData();
          this.dataReady = true;
          this.isLoading = false;
          this.loadError = "";
        });
        clearLocalData();
        if (auth.currentUser) this._createInitialDocument();
      },
      (error) => {
        runInAction(() => {
          this.loadError = this._friendlyLoadError(error);
          this.isLoading = false;
        });
      }
    );
  }

  _initAuth() {
    onAuthStateChanged(auth, (u) => {
      runInAction(() => (this.user = u));
      if (u && this.documentMissing) this._createInitialDocument();
    });
  }

  _friendlyLoadError(error) {
    if (error?.code === "permission-denied") {
      return "ليست لديك صلاحية قراءة البيانات. تحقق من إعدادات Firestore.";
    }
    if (error?.code === "unavailable" || error?.code === "network-request-failed") {
      return "تعذّر الاتصال. تحقق من الإنترنت ثم أعد المحاولة.";
    }
    return "تعذّر تحميل البيانات من Firebase. أعد المحاولة.";
  }

  async _createInitialDocument() {
    if (!this.documentMissing || !auth.currentUser || this.initialWriteInProgress) return;

    this.initialWriteInProgress = true;
    this.dataReady = false;
    this.isLoading = true;
    this.loadError = "";
    const initial = toJS(this.data || defaultData());
    try {
      await setDoc(this.docRef, initial);
      runInAction(() => {
        this.data = initial;
        this.dataReady = true;
        this.isLoading = false;
        this.documentMissing = false;
        this.loadError = "";
      });
    } catch (error) {
      runInAction(() => {
        this.loadError = this._friendlyLoadError(error);
        this.dataReady = false;
        this.isLoading = false;
      });
    } finally {
      runInAction(() => (this.initialWriteInProgress = false));
    }
  }

  retryLoading() {
    this._initFirestore();
    if (this.documentMissing && auth.currentUser) this._createInitialDocument();
  }

  get canEdit() {
    return !!this.user && this.dataReady && !this.isLoading;
  }

  setTab(t) {
    this.tab = t;
  }

  showToast(msg) {
    this.toast = msg;
    setTimeout(() => runInAction(() => (this.toast = "")), 2200);
  }

  async login(email, password) {
    await signInWithEmailAndPassword(auth, email, password);
  }
  logout() {
    this.tab = "home";
    return signOut(auth);
  }

  // Persists the CURRENT state of `this.data` to Firestore. Call this after
  // mutating `this.data` in place; toJS() strips MobX's observable wrappers,
  // since Firestore's SDK expects plain objects/arrays.
  async _persist(msg) {
    this.busy = true;
    try {
      await setDoc(this.docRef, toJS(this.data));
      if (msg) this.showToast(msg);
    } catch (e) {
      this.showToast("تعذّر الحفظ: تحقق من صلاحيات الكتابة");
    } finally {
      runInAction(() => (this.busy = false));
    }
  }

  // ---------------- derived values (plain methods, not @computed, since
  // they take arguments - MobX still tracks whichever observables they
  // read while an observer component is rendering) ----------------
  computeRow(i) {
    const cur = this.data.readings[i];
    const prev = i > 0 ? this.data.readings[i - 1] : null;
    const consumption = prev ? cur.reading - prev.reading : null;
    const total = consumption !== null ? consumption * readingPrice(cur, this.data.pricePerKwh) : null;
    let occCount = 0;
    this.data.apartments.forEach((_, idx) => {
      if (isOccupied(cur, idx)) occCount++;
    });
    const share = total !== null && occCount > 0 ? total / occCount : null;
    return { consumption, total, share, occCount };
  }

  computeApartmentTotals(aptIdx) {
    let due = 0;
    this.data.readings.forEach((_, i) => {
      const c = this.computeRow(i);
      if (c.share !== null && isOccupied(this.data.readings[i], aptIdx)) due += c.share;
    });
    const records = this.data.paymentRecords[aptIdx] || [];
    const paid = records.reduce((acc, r) => acc + r.amount, 0);
    return { due, paid, balance: due - paid };
  }

  computeMonthlyPayment(aptIdx, readingId, due) {
    const records = this.data.paymentRecords[aptIdx] || [];
    const unassignedPayments = records
      .filter((record) => !record.readingId)
      .reduce((sum, record) => sum + Number(record.amount || 0), 0);
    let unassignedRemaining = unassignedPayments;

    for (let i = 1; i < this.data.readings.length; i++) {
      const reading = this.data.readings[i];
      const row = this.computeRow(i);
      const monthDue = isOccupied(reading, aptIdx) ? row.share || 0 : 0;
      const assignedPaid = records
        .filter((record) => record.readingId === reading.id)
        .reduce((sum, record) => sum + Number(record.amount || 0), 0);
      const amountStillDue = Math.max(0, monthDue - assignedPaid);
      const allocatedUnassigned = Math.min(amountStillDue, unassignedRemaining);
      unassignedRemaining -= allocatedUnassigned;

      if (reading.id === readingId) {
        const paid = Math.min(due, assignedPaid + allocatedUnassigned);
        const remaining = Math.max(0, due - paid);
        return {
          paid,
          assignedPaid,
          allocatedUnassigned,
          remaining,
          isPaid: remaining < 0.005,
        };
      }
    }

    const remaining = Math.max(0, due);
    return {
      paid: 0,
      assignedPaid: 0,
      allocatedUnassigned: 0,
      remaining,
      isPaid: remaining < 0.005,
    };
  }

  get rows() {
    return this.data.readings.map((r, i) => ({ r, i, ...this.computeRow(i) }));
  }
  get historyRows() {
    return this.rows.filter((x) => x.consumption !== null).slice().reverse();
  }
  get latest() {
    return this.rows.length ? this.rows[this.rows.length - 1] : null;
  }

  // ---------------- actions: each mutates `this.data` in place, then persists ----------------
  renameBuilding(name) {
    this.data.buildingName = name || this.data.buildingName;
    this._persist();
  }
  renameApartment(idx, name) {
    this.data.apartments[idx].name = name || this.data.apartments[idx].name;
    this._persist("تم حفظ اسم الشقة");
  }
  // يثبّت السعر الحالي على كل القراءات التي لا تحمل سعرًا خاصًا بها،
  // حتى لا يتغيّر حساب الأشهر السابقة عند تغيير السعر العام.
  _freezeExistingPrices() {
    const old = this.data.pricePerKwh;
    this.data.readings.forEach((r) => {
      if (r.price === undefined || r.price === null) r.price = old;
    });
  }
  setPrice(val) {
    const v = parseFloat(val);
    const next = isNaN(v) ? 0 : v;
    if (next === this.data.pricePerKwh) return;
    this._freezeExistingPrices();
    this.data.pricePerKwh = next;
    this._persist("تم حفظ سعر الوحدة. يُطبَّق على القراءات الجديدة فقط");
  }
  // يتحقق من قيمة قراءة معدّلة: لا تقل عن السابقة ولا تزيد عن التالية.
  validateReadingValue(readingId, val) {
    const idx = this.data.readings.findIndex((x) => x.id === readingId);
    if (idx < 0) return "القراءة غير موجودة";
    const v = parseFloat(val);
    if (!Number.isFinite(v)) return "أدخل رقم قراءة صحيح";
    const prev = idx > 0 ? this.data.readings[idx - 1] : null;
    const next = this.data.readings[idx + 1];
    if (prev && v < prev.reading)
      return "القراءة يجب ألا تقل عن قراءة الشهر السابق (" + fmt(prev.reading) + ")";
    if (next && v > next.reading)
      return "القراءة يجب ألا تزيد عن قراءة الشهر التالي (" + fmt(next.reading) + ")";
    return null;
  }
  // تعديل قراءة شهر سابق. الدفعات المسجلة لا تُمس، وتُعاد الحسابات تلقائيًا.
  setReadingValue(readingId, val) {
    const e = this.validateReadingValue(readingId, val);
    if (e) return e;
    const r = this.data.readings.find((x) => x.id === readingId);
    r.reading = parseFloat(val);
    this._persist("تم تعديل القراءة وإعادة حساب الفواتير");
    return null;
  }
  setReadingPrice(readingId, val) {
    const r = this.data.readings.find((x) => x.id === readingId);
    const v = parseFloat(val);
    if (!r || isNaN(v) || v < 0) return;
    if (Number(r.price) === v) return;
    r.price = v;
    this._persist("تم تحديث سعر الوحدة لهذا الشهر");
  }
  toggleOccupied(readingId, idx) {
    const r = this.data.readings.find((x) => x.id === readingId);
    if (!r) return;
    if (!r.occupied) r.occupied = {};
    r.occupied[idx] = !isOccupied(r, idx);
    this._persist();
  }
  editReadingMonth(readingId, month) {
    const r = this.data.readings.find((x) => x.id === readingId);
    if (!r) return;
    r.month = month || r.month;
    this._persist("تم تحديث اسم الشهر");
  }
  addReading(month, readingVal, occupiedMap, priceVal) {
    const v = parseFloat(readingVal);
    if (isNaN(v)) return "أدخل رقم قراءة صحيح";
    const price = priceVal === undefined ? this.data.pricePerKwh : parseFloat(priceVal);
    if (!Number.isFinite(price) || price < 0) return "أدخل سعر وحدة صحيح";
    const last = this.data.readings[this.data.readings.length - 1];
    if (last && v < last.reading) {
      return (
        "القراءة الجديدة يجب أن تكون أكبر من أو تساوي آخر قراءة (" +
        fmt(last.reading) +
        ")"
      );
    }
    if (price !== this.data.pricePerKwh) {
      this._freezeExistingPrices();
      this.data.pricePerKwh = price;
    }
    this.data.readings.push({
      id: "r" + Date.now(),
      month: month || `قراءة ${this.data.readings.length + 1}`,
      reading: v,
      price,
      occupied: occupiedMap,
    });
    this._persist("تم حفظ القراءة الجديدة");
    return null;
  }
  addPaymentRecord(aptIdx, amount, note) {
    if (isNaN(amount) || amount <= 0) return "أدخل مبلغًا صحيحًا أكبر من صفر";
    if (!this.data.paymentRecords[aptIdx]) this.data.paymentRecords[aptIdx] = [];
    this.data.paymentRecords[aptIdx].push({
      id: "p" + Date.now(),
      amount,
      note,
      ts: Date.now(),
    });
    this._persist("تم تسجيل الدفعة");
    return null;
  }
  addMonthlyPaymentRecord(aptIdx, readingId) {
    const readingIndex = this.data.readings.findIndex((reading) => reading.id === readingId);
    if (readingIndex < 1) return "لا يمكن تسجيل دفعة لهذا الشهر.";
    if (!isOccupied(this.data.readings[readingIndex], aptIdx)) {
      return "هذه الشقة غير مسكونة في هذا الشهر.";
    }

    const { share } = this.computeRow(readingIndex);
    if (share === null || share <= 0) return "لا يوجد مبلغ مستحق لهذا الشهر.";

    const { remaining } = this.computeMonthlyPayment(aptIdx, readingId, share);
    if (remaining < 0.005) return "تم سداد مستحقات هذا الشهر بالفعل.";

    if (!this.data.paymentRecords[aptIdx]) this.data.paymentRecords[aptIdx] = [];
    this.data.paymentRecords[aptIdx].push({
      id: "p" + Date.now(),
      amount: remaining,
      note: `سداد ${this.data.readings[readingIndex].month}`,
      readingId,
      ts: Date.now(),
    });
    this._persist("تم تسجيل سداد مستحقات الشهر");
    return null;
  }
  undoMonthlyPaymentRecord(aptIdx, readingId) {
    const records = this.data.paymentRecords[aptIdx] || [];
    const monthlyRecords = records.filter((record) => record.readingId === readingId);
    if (!monthlyRecords.length) return;

    const amount = monthlyRecords.reduce(
      (sum, record) => sum + Number(record.amount || 0),
      0
    );
    const month = this.data.readings.find((reading) => reading.id === readingId)?.month;
    this.data.paymentRecords[aptIdx] = records.filter(
      (record) => record.readingId !== readingId
    );
    this._persist(
      `تم التراجع عن سداد ${fmt(amount)}${month ? ` عن شهر ${month}` : ""} وإعادة المبلغ للمستحقات`
    );
  }
  deletePaymentRecord(aptIdx, recordId) {
    if (!window.confirm("حذف هذه الدفعة من السجل؟")) return;
    this.data.paymentRecords[aptIdx] = (this.data.paymentRecords[aptIdx] || []).filter(
      (r) => r.id !== recordId
    );
    this._persist("تم حذف الدفعة");
  }
  resetAllData() {
    if (
      !window.confirm(
        "سيتم حذف كل القراءات والأرصدة والدفعات والإعدادات نهائيًا ولا يمكن التراجع. متابعة؟"
      )
    )
      return;
    this.data = defaultData();
    this._persist("تم مسح جميع البيانات");
  }
}

export const store = new BuildingStore();
