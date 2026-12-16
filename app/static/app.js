"use strict";
const $ = id => document.getElementById(id);
const modal = $("modal");
let user = null, floor = 0, page = "catalog", revision = 0;
const token = () => sessionStorage.getItem("token");
function node(tag, text, cls) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (cls) item.className = cls;
  return item;
}
function button(text, action, cls) {
  const el = node("button", text, cls);
  el.type = "button";
  el.onclick = action;
  return el;
}
async function api(path, method = "GET", data) {
  const headers = {"Content-Type":"application/json"};
  if (token()) headers.Authorization = "Bearer " + token();
  let result;
  try {
    result = await fetch(path, {method, headers, body: data && JSON.stringify(data)});
  } catch {
    throw Error(t("network"));
  }
  if (!result.ok) {
    const error = await result.json().catch(() => ({}));
    if (result.status === 401 && token()) {
      sessionStorage.removeItem("token");
      user = null;
      syncAccount();
    }
    throw Error(apiMessage(error.detail));
  }
  return result.status === 204 ? null : result.json();
}
function syncAccount() {
  $("account").textContent = user ? user.username + " · " + t("signOut") : t("signIn");
  $("add").hidden = !(user?.coordinator && page === "catalog");
}
function dialog(title, markup) {
  $("body").innerHTML = markup;
  modal.classList.remove("auth-dialog");
  const heading = node("h2", title);
  heading.id = "dialog-title";
  $("body").prepend(heading);
  $("message").textContent = "";
  if (!modal.open) modal.showModal();
}
function onSubmit(handler) {
  const form = $("body").querySelector("form");
  form.addEventListener("input", event => event.target.setCustomValidity?.(""), true);
  form.addEventListener("invalid", event => {
    const field = event.target;
    if (field.validity.customError) return;
    let key = "invalid";
    if (field.validity.valueMissing) key = "required";
    else if (field.name === "password") key = "passwordLength";
    else if (field.name === "username") key = "emailDomain";
    else if (field.name === "participants") key = "wrongSize";
    else if (field.name === "day") key = "futureSlot";
    field.setCustomValidity(t(key));
  }, true);
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    $("message").textContent = t("wait");
    try { await handler(new FormData(form)); }
    catch (err) { $("message").textContent = err.message; }
    finally { submit.disabled = false; }
  };
}
function auth(register = false, next = render) {
  dialog(register ? t("registerTitle") : t("loginTitle"), `
    <form><label>${t("email")}<input name="username" type="email" required maxlength="75" placeholder="name@sdu.edu.kz" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
    <label>${t("password")}<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="${register ? "new-password" : "current-password"}"></label>
    <button type="submit" class="primary">${register ? t("register") : t("signIn")}</button></form>`);
  modal.classList.add("auth-dialog");
  const brand = node("div", undefined, "auth-brand");
  const logo = node("img");
  logo.src = "/sdu-library.png";
  logo.alt = "";
  brand.append(logo, node("span", "SDU Library Booking"));
  const modes = node("div", undefined, "auth-modes");
  for (const [mode, label] of [[false, t("loginTab")], [true, t("registerTitle")]]) {
    const choice = button(label, () => auth(mode, next));
    choice.setAttribute("aria-pressed", String(mode === register));
    modes.append(choice);
  }
  $("body").prepend(brand, modes);
  const email = $("body").querySelector("input[name=username]");
  function validateEmail() {
    const [local, domain] = email.value.split("@");
    const valid = domain?.toLowerCase() === "sdu.edu.kz" && local.length <= 64 &&
      !local.startsWith(".") && !local.endsWith(".") && !local.includes("..");
    email.setCustomValidity(email.value && !valid ? t("emailDomain") : "");
  }
  email.addEventListener("input", validateEmail);
  email.addEventListener("change", validateEmail);
  const password = $("body").querySelector("input[name=password]");
  const field = node("div", undefined, "password-field");
  password.before(field);
  const toggle = button(t("show"), () => {
    password.type = password.type === "password" ? "text" : "password";
    toggle.textContent = password.type === "password" ? t("show") : t("hide");
  });
  field.append(password, toggle);
  onSubmit(async form => {
    const data = Object.fromEntries(form);
    if (register) await api("/auth/register", "POST", data);
    const result = await api("/auth/login", "POST", data);
    sessionStorage.setItem("token", result.access_token);
    user = await api("/auth/me");
    syncAccount();
    modal.close();
    await next();
  });
}
function capacity(room) {
  return room.max_participants ? room.min_participants + "–" + room.max_participants : room.min_participants + "+";
}
function booking(room) {
  if (!user) return auth(false, () => booking(room));
  dialog(roomName(room.name), `<form><label>${t("date")}<input id="day" name="day" type="date" required></label>
    <label>${t("time")}<select id="slot" name="starts_at" required></select></label>
    <label>${t("partySize")}<input id="count" name="participants" type="number" required></label>
    <button id="reserve" type="submit" class="primary">${t("book")}</button></form>`);
  const day = $("day"), select = $("slot"), submit = $("reserve");
  day.min = day.value = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Almaty"}).format(new Date());
  $("count").min = $("count").value = room.min_participants;
  if (room.max_participants) $("count").max = room.max_participants;
  async function loadSlots() {
    const date = day.value;
    select.replaceChildren();
    submit.disabled = true;
    $("message").textContent = t("scheduleLoading");
    try {
      const slots = await api("/rooms/" + room.id + "/slots?day=" + date);
      if (day.value !== date || !$("slot") || $("slot") !== select) return;
      for (const slot of slots.filter(s => s.available))
        select.add(new Option(slot.starts_at.slice(0,5) + " — " + slot.ends_at.slice(0,5), slot.starts_at));
      submit.disabled = !select.length;
      $("message").textContent = select.length ? "" : t("noSlots");
    } catch (err) { $("message").textContent = err.message; }
  }
  day.onchange = loadSlots;
  loadSlots();
  onSubmit(async form => {
    await api("/bookings", "POST", {room_id:room.id, day:form.get("day"), starts_at:form.get("starts_at"), participants:Number(form.get("participants"))});
    modal.close();
    page = "mine";
    await render();
    $("status").textContent = t("booked");
  });
}
function manage(room) {
  dialog(room ? t("editRoom") : t("newRoom"), `<form>
  <label>${t("name")}<input name="name" required maxlength="120"></label>
  <label>${t("type")}<select name="kind"><option value="group">${t("group")}</option><option value="conference">${t("conference")}</option></select></label>
  <label>${t("floor")}<select name="floor"><option>1</option><option>2</option></select></label><button type="submit" class="primary">${t("save")}</button></form>`);
  const fields = $("body").querySelector("form").elements;
  if (room) {
    for (const key of ["name","kind","floor"]) fields.namedItem(key).value = room[key];
    $("body").append(button(t("removeRoom"), async () => {
      if (!confirm(t("confirmRemove"))) return;
      try { await api("/rooms/" + room.id,"DELETE"); modal.close(); await render(); }
      catch (err) { $("message").textContent = err.message; }
    }));
  }
  onSubmit(async data => {
    await api(room ? "/rooms/" + room.id : "/rooms", room ? "PUT" : "POST",
      {name:data.get("name"),kind:data.get("kind"),floor:Number(data.get("floor"))});
    modal.close();
    await render();
  });
}
function roomCard(room) {
  const card = node("article");
  if (room.floor === 2 && room.kind !== "conference") card.append(node("div",capacity(room),"illustration"));
  else {
    const img = node("img");
    img.alt = "";
    img.src = room.kind === "conference" ? (room.floor === 2 ? "/large-hall.jpg" : "/hall.jpg") : room.id === 2 ? "/group.jpg" : "/group-door.jpg";
    card.append(img);
  }
  card.append(node("small",floorLabel(room.floor)),node("h3",roomName(room.name)),node("p",peopleLabel(capacity(room))));
  const actions = node("div",undefined,"actions");
  actions.append(button(t("chooseTime"),() => booking(room),"primary"));
  if (user?.coordinator) actions.append(button(t("edit"),() => manage(room)));
  card.append(actions);
  return card;
}
function bookingCard(b) {
  const card = node("article");
  card.append(node("small",b.cancelled ? t("cancelled") : b.checked_in_at ? t("checkedIn") : t("confirmed")),node("h3",roomName(b.room_name)),
    node("p",dayLabel(b.day) + " · " + b.starts_at.slice(0,5)),node("p",peopleLabel(b.participants)));
  if (b.cancelled || b.checked_in_at) return card;
  const actions = node("div",undefined,"actions");
  actions.append(button(t("showQr"), () => showQr(b), "primary"), button(t("cancelBooking"), async () => {
    if (!confirm(t("confirmCancel"))) return;
    try { await api("/bookings/" + b.id + "/cancel","POST"); await render(); }
    catch (err) { $("status").textContent = err.message; }
  }));
  card.append(actions);
  return card;
}
function dayLabel(day) {
  return new Intl.DateTimeFormat(language, {dateStyle:"medium", timeZone:"UTC"}).format(new Date(day + "T00:00:00Z"));
}
async function showQr(b) {
  dialog(t("qrTitle"), `<p>${t("qrHint")}</p><div class="qr"></div>`);
  $("message").textContent = t("wait");
  try {
    const qr = await api("/bookings/" + b.id + "/qr");
    $("body").querySelector(".qr").innerHTML = qr.svg;
    $("message").textContent = roomName(b.room_name) + " · " + dayLabel(b.day) + " · " + b.starts_at.slice(0,5);
  } catch (err) { $("message").textContent = err.message; }
}
async function checkIn(code) {
  if (!user) return auth(false, () => checkIn(code));
  dialog(t("checkInTitle"), "");
  $("message").textContent = t("wait");
  try {
    const b = await api("/bookings/check-in/" + code);
    const state = b.cancelled ? t("cancelled") : b.checked_in_at ? t("checkedIn") : t("confirmed");
    $("body").append(node("p", roomName(b.room_name) + " · " + dayLabel(b.day) + " · " + b.starts_at.slice(0,5)),
      node("p", b.username + " · " + peopleLabel(b.participants)), node("p", state));
    $("message").textContent = "";
    if (b.cancelled || b.checked_in_at) return;
    $("body").append(button(t("checkIn"), async event => {
      event.target.disabled = true;
      try { await api("/bookings/check-in/" + code, "POST"); $("message").textContent = t("checkInDone"); }
      catch (err) { $("message").textContent = err.message; event.target.disabled = false; }
    }, "primary"));
  } catch (err) { $("message").textContent = err.message; }
}
// Coordinates follow the supplied plans. Each label opens the catalogue booking flow.
const layouts = {
  1: [["small1", "groupCode", 1], ["small2", "groupCode", 2], ["hall1", "hallCode", 1]],
  2: [["hall2", "hallCode", 2]],
};
let mapFloor = 1;
function drawPlan(rooms) {
  const map = $("map"), key = $("map-key");
  $("map-floors").replaceChildren();
  for (const number of [1, 2]) {
    const tab = button(floorLabel(number), () => {
      mapFloor = number;
      drawPlan(rooms);
      $("map-floors").children[number - 1].focus();
    });
    tab.setAttribute("aria-pressed", String(number === mapFloor));
    $("map-floors").append(tab);
  }
  map.dataset.floor = mapFloor;
  map.replaceChildren(node("span", t("reading"), "reading"));
  const desks = node("div", undefined, "desks");
  desks.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 6; i++) desks.append(node("i"));
  map.append(desks);
  key.replaceChildren();
  for (const [position, prefix, number] of layouts[mapFloor]) {
    const code = t(prefix) + number;
    const room = rooms.find(r => r.map_position === position && r.floor === mapFloor);
    if (!room) continue;
    const open = () => booking(room);
    const area = button(code, open, "area " + position);
    area.setAttribute("aria-label", t("chooseTime") + ": " + roomName(room.name));
    area.title = roomName(room.name);
    map.append(area);
    const entry = button("", open, "key-room");
    const text = node("span");
    text.append(node("strong",roomName(room.name)),node("small",peopleLabel(capacity(room))));
    entry.append(node("b",code),text);
    key.append(entry);
  }
  if (!key.children.length) key.append(node("p",t("noMapRooms")));
}
async function render() {
  const version = ++revision;
  const catalogue = page === "catalog";
  syncAccount();
  $("plans").hidden = true;
  document.querySelector(".hero").hidden = !catalogue;
  $("toolbar").querySelector("h2").textContent = catalogue ? t("catalogue") : t("mine");
  $("filters").replaceChildren();
  if (catalogue) for (const f of [0,1,2]) {
    const tab = button(f ? floorLabel(f) : t("allFloors"),() => {floor = f; render();});
    tab.setAttribute("aria-pressed",f === floor);
    $("filters").append(tab);
  }
  $("status").textContent = t("loading");
  $("cards").replaceChildren();
  try {
    let items = await api(catalogue ? "/rooms" : "/bookings/me");
    if (version !== revision) return;
    if (catalogue) { drawPlan(items); $("plans").hidden = false; }
    if (catalogue && floor) items = items.filter(item => item.floor === floor);
    $("status").textContent = items.length ? "" : catalogue ? t("emptyFloor") : t("emptyBookings");
    $("cards").replaceChildren(...items.map(catalogue ? roomCard : bookingCard));
  } catch (err) { if (version === revision) $("status").textContent = err.message; }
}
$("catalog").onclick = () => { page = "catalog"; render(); };
$("mine").onclick = () => {
  const show = () => { page = "mine"; return render(); };
  if (user) show(); else auth(false,show);
};
$("account").onclick = () => {
  if (!user) return auth();
  sessionStorage.removeItem("token"); user = null; page = "catalog"; render();
};
$("add").onclick = () => manage();
languageSelect.onchange = () => {
  language = languageSelect.value;
  localStorage.setItem("sdu-language", language);
  translatePage();
  render();
};
translatePage();
modal.querySelector(".close").onclick = () => modal.close();
(async () => {
  const pending = new URLSearchParams(location.search).get("checkin");
  if (pending) history.replaceState(null, "", "/");
  if (token()) {
    try { user = await api("/auth/me"); }
    catch (err) { $("status").textContent = err.message; }
  }
  await render();
  if (pending) checkIn(pending);
})();
