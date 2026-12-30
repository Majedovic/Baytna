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
                    $("home").hidden=true;
          $("inside").hidden=false;
          refresh();
          $("title").focus();
        })
      );
    });

    $("tasks").replaceChildren();

    const list=data.tasks.filter(
      t=>t.section===current
    );

    if(!list.length)
      $("tasks").textContent="ما فيه طلبات حالياً";

    list.forEach(t=>{
      const row=document.createElement("div");
      row.className="task";

      const label=document.createElement("span");
      label.textContent=t.title;
      if(t.done) label.className="done";

      row.append(
        button(t.done?"✅":"⬜","",()=>{
          change({action:"toggle",id:t.id});
        }),
        label,
        button("حذف","delete",()=>{
          if(confirm("حذف الطلب؟"))
            change({action:"delete",id:t.id});
        })
      );
      $("tasks").append(row);
    });

    $("status").textContent="تمت المزامنة ✓";
  } catch(e){
    $("status").textContent=e.message;
  }
}

async function change(data){
  try {
    await api(data);
    await refresh();
    return true;
  } catch(e){
    $("status").textContent=e.message;
    return false;
  }
}

function back(){
  current=null;
  $("inside").hidden=true;
  $("home").hidden=false;
  refresh();
}

function newSection(){
  const name=prompt("اسم القسم الجديد")?.trim();
  if(name) change({action:"section",name});
}

$("taskForm").onsubmit=async e=>{
  e.preventDefault();
  const title=$("title").value.trim();
  if(!title) return;
  if(await change({
    action:"add",section:current,title
  })) $("title").value="";
};

refresh();
setInterval(refresh,3000);
</script>
</body>
</html>`;

const key = process.env.HOME_KEY;

if (!key) {
  throw Error("حدد رمز الدخول في HOME_KEY");
}

http.createServer(async (req,res) => {
  if(req.url === "/" && req.method === "GET"){
    res.writeHead(200,{
      "Content-Type":"text/html; charset=utf-8"
    });
    return res.end(html);
  }

  if(req.url !== "/api" || req.method !== "POST"){
    res.writeHead(404);
    return res.end();
  }

  if(req.headers["x-key"] !== key){
    res.writeHead(403);
    return res.end();
  }

  try {
    let body="";
    req.setEncoding("utf8");

    for await(const chunk of req){
      body+=chunk;
      if(body.length>10000) throw Error();
    }

    const d=JSON.parse(body);

    if(d.action==="section" &&
       typeof d.name==="string" && d.name.trim()){
      addSection.run(d.name.trim().slice(0,50));
    }

    if(d.action==="add" &&
       typeof d.title==="string" && d.title.trim()){
      db.prepare(
        "INSERT INTO tasks(section,title) " +
        "SELECT id,? FROM sections WHERE id=?"
      ).run(d.title.trim().slice(0,200),d.section);
    }

    if(d.action==="toggle"){
      db.prepare(
        "UPDATE tasks SET done=1-done WHERE id=?"
      ).run(d.id);
    }

    if(d.action==="delete"){
      db.prepare(
        "DELETE FROM tasks WHERE id=?"
      ).run(d.id);
    }

    res.writeHead(200,{
      "Content-Type":"application/json; charset=utf-8",
      "Cache-Control":"no-store"
    });

    res.end(JSON.stringify({
      sections:db.prepare(
        "SELECT * FROM sections ORDER BY id"
      ).all(),
      tasks:db.prepare(
        "SELECT * FROM tasks ORDER BY done,id DESC"
      ).all()
    }));
  } catch {
    res.writeHead(400);
    res.end();
  }
}).listen(process.env.PORT || 3000);
