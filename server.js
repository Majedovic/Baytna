const http = require("node:http");
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync("baytna.db");

db.exec(`
CREATE TABLE IF NOT EXISTS sections (
  id INTEGER PRIMARY KEY,
  name TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY,
  section INTEGER,
  title TEXT,
  done INTEGER DEFAULT 0
);
`);

const addSection = db.prepare(
  "INSERT OR IGNORE INTO sections(name) VALUES (?)"
);

["🛒 البقالة", "💊 الصيدلية", "🍔 المطعم", "🚗 مشاوير"]
  .forEach(name => addSection.run(name));

const html = `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport"
 content="width=device-width, initial-scale=1">
<title>بيتنا</title>
<style>
* { box-sizing:border-box }
body {
  background:#f5f7f6;
  font-family:Tahoma,Arial;
  margin:0;
  color:#183e35;
}
main {
  max-width:550px;
  margin:auto;
  padding:22px;
}
header {
  background:#185b49;
  color:white;
  padding:25px;
  border-radius:24px;
  margin-bottom:24px;
}
h1 { margin:0 0 10px }
.grid {
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:14px;
}
button,input {
  font:inherit;
  border:0;
  border-radius:16px;
  padding:15px;
}
button { cursor:pointer }
.card {
  background:white;
  color:#185b49;
  min-height:125px;
  font-weight:bold;
  font-size:19px;
  box-shadow:0 4px 15px #00000008;
}
.primary {
  background:#185b49;
  color:white;
}
.add {
  width:100%;
  margin-top:20px;
  background:#e0eee8;
  color:#185b49;
}
form {
  display:flex;
  gap:8px;
  margin:20px 0;
}
input {
  width:100%;
  min-width:0;
  background:white;
}
.task {
  display:flex;
  align-items:center;
  gap:10px;
  background:white;
  border-radius:16px;
  padding:12px;
  margin-bottom:10px;
}
.task span {
  flex:1;
  overflow-wrap:anywhere;
}
.done {
  text-decoration:line-through;
  opacity:.5;
}
.delete {
  background:#fff0ef;
  color:#b53636;
}
#status {
  font-size:13px;
  color:#667;
  text-align:center;
}
[hidden] { display:none!important }
</style>
</head>
<body>
<main>
<header>
<h1>🏠 بيتنا</h1>
<div>كل احتياجات البيت في مكان واحد</div>
</header>

<section id="home">
<h2>وش نحتاج اليوم؟</h2>
<div class="grid" id="sections"></div>
<button class="add" onclick="newSection()">
＋ إضافة قسم جديد
</button>
</section>

<section id="inside" hidden>
<button onclick="back()">→ الرئيسية</button>
<h2 id="heading"></h2>
<form id="taskForm">
<input id="title" placeholder="اكتب طلبك هنا..."
 maxlength="200" required>
<button class="primary">إضافة</button>
</form>
<div id="tasks"></div>
</section>
<p id="status"></p>
</main>

<script>
const $ = id => document.getElementById(id);
let current = null;
let key = sessionStorage.getItem("key")
  || prompt("أدخل رمز البيت");

async function api(data) {
  const response = await fetch("/api", {
    method:"POST",
    headers:{
      "Content-Type":"application/json",
      "X-Key":key || ""
    },
    body:JSON.stringify(data)
  });

  if(response.status===403){
    sessionStorage.removeItem("key");
    throw Error("رمز الدخول غير صحيح، أعد تحميل الصفحة");
  }
  if(!response.ok) throw Error("تعذر حفظ البيانات");
  sessionStorage.setItem("key",key);
  return response.json();
}

function button(text,style,action){
  const b=document.createElement("button");
  b.textContent=text;
  b.className=style;
  b.onclick=action;
  return b;
}

async function refresh(){
  try {
    const data=await api({action:"read"});
    $("sections").replaceChildren();

    data.sections.forEach(s=>{
      const count=data.tasks.filter(
        t=>t.section===s.id&&!t.done
      ).length;

      $("sections").append(
        button(s.name+" ("+count+")","card",()=>{
          current=s.id;
          $("heading").textContent=s.name;
          $("home").h
