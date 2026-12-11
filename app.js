'use strict';
/* WOW Hardware — Bihar. Single-file client app.
   Data layer = localStorage + BroadcastChannel (demo, multi-tab realtime).
   Swap the `DB` section for Firebase/Supabase calls for production (see README). */

const DIST=["Araria","Arwal","Aurangabad","Banka","Begusarai","Bhagalpur","Bhojpur (Ara)","Buxar","Darbhanga","East Champaran (Motihari)","Gaya","Gopalganj","Jamui","Jehanabad","Kaimur (Bhabua)","Katihar","Khagaria","Kishanganj","Lakhisarai","Madhepura","Madhubani","Munger","Muzaffarpur","Nalanda","Nawada","Patna","Purnia","Rohtas (Sasaram)","Saharsa","Samastipur","Saran (Chhapra)","Sheikhpura","Sheohar","Sitamarhi","Siwan","Supaul","Vaishali (Hajipur)","West Champaran (Bettiah)"];
const CATS=["Welding","Plumbing","Electrical","Cement & Tiles","Paint","Carpentry","Hardware Tools","Pipes & Fittings","AC/Appliance Repair"];
const CE={"Welding":"🔥","Plumbing":"🚰","Electrical":"💡","Cement & Tiles":"🧱","Paint":"🎨","Carpentry":"🪚","Hardware Tools":"🔧","Pipes & Fittings":"🔩","AC/Appliance Repair":"❄️"};
const KW={"Welding":["weld","वेल्ड","gate","गेट","grill","ग्रिल","लोहा","welding"],"Plumbing":["plumb","नल","nal","tap","bathroom","बाथरूम","leak","लीक","टंकी","tanki"],"Electrical":["electric","बिजली","bijli","wiring","fan","पंखा","switch","led","इलेक्ट्रिक"],"Cement & Tiles":["cement","सीमेंट","tile","टाइल","tiles","2x2","बालू","sand","ईंट","brick","गिट्टी"],"Paint":["paint","पेंट","रंग","putty","पुट्टी"],"Carpentry":["carpent","बढ़ई","लकड़ी","door","दरवाजा","furniture","plywood","खिड़की"],"Hardware Tools":["hammer","drill","tool","औज़ार","screw","nut","bolt","हथौड़ा","ड्रिल"],"Pipes & Fittings":["pipe","पाइप","fitting","pvc","elbow","valve"],"AC/Appliance Repair":["ac","एसी","fridge","फ्रिज","washing","cooler","कूलर","मरम्मत","repair"]};
const STEPS=[["pending","बुकिंग"],["accepted","स्वीकार"],["onway","रास्ते में"],["started","काम शुरू"],["completed","पूरा"]];
const PAGE=12, KEY="wow_db_v1", SESSK="wow_session";

/* ---------- utils ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=p=>p+Math.random().toString(36).slice(2,9);
const now=()=>Date.now();
const val=id=>{const e=document.getElementById(id);return e?e.value.trim():""};
const ago=t=>{const m=Math.round((now()-t)/60000);return m<1?"अभी":m<60?m+" मिनट पहले":m<1440?Math.round(m/60)+" घंटे पहले":Math.round(m/1440)+" दिन पहले"};
const rs=n=>"₹"+Number(n||0).toLocaleString("en-IN");
const debounce=(f,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f(...a),ms)}};
let tt;function toast(m){const e=$("#toast");e.textContent=m;e.style.display="block";clearTimeout(tt);tt=setTimeout(()=>e.style.display="none",3500)}
function beep(){try{const a=new(window.AudioContext||window.webkitAudioContext)(),o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);o.frequency.value=880;g.gain.value=.2;o.start();setTimeout(()=>{o.frequency.value=1175},150);setTimeout(()=>{o.stop();a.close()},400)}catch(e){}}
const sheet=h=>{$("#sheetBody").innerHTML=h;$("#sheet").classList.add("on")};
const closeSheet=()=>{$("#sheet").classList.remove("on");$("#sheetBody").innerHTML=""};
$("#sheet").addEventListener("click",e=>{if(e.target.id==="sheet")closeSheet()});
const safe=fn=>async(...a)=>{try{return await fn(...a)}catch(e){console.error(e);toast("कुछ गड़बड़ हुई, दोबारा कोशिश करें / Something went wrong — please retry")}};
window.addEventListener("error",e=>{console.error(e.error);toast("ऐप में छोटी समस्या आई, ठीक किया जा रहा है")});
window.addEventListener("unhandledrejection",e=>{console.error(e.reason);toast("नेटवर्क/डेटा समस्या — दोबारा कोशिश करें")});

/* image compression -> WebP/JPEG, target <=~200KB */
function compress(file,max=1000){return new Promise((res,rej)=>{const r=new FileReader();r.onerror=rej;r.onload=()=>{const im=new Image();im.onerror=rej;im.onload=()=>{let w=im.width,h=im.height,k=Math.min(1,max/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(im,0,0,w,h);let q=.8,u;const t=c.toDataURL("image/webp",q).startsWith("data:image/webp")?"image/webp":"image/jpeg";do{u=c.toDataURL(t,q);q-=.1}while(u.length*.75>200000&&q>.3);res(u)};im.src=r.result};r.readAsDataURL(file)})}

/* ---------- DB (replace with Firebase/Supabase in production) ---------- */
const bc="BroadcastChannel" in window?new BroadcastChannel("wow"):null;
function load(){try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}}
function seed(){
  const t=now(),d={users:[],sellers:[],items:[],posts:[],orders:[],msgs:[],logs:[],notices:[],settings:{commission:5,deliveryFee:0,adminId:"admin",adminPass:"wow@12345",adminPhone:"9000000000"},seq:8492};
  d.sellers=[
   {id:"s1",shop:"Singh Welding Works",owner:"Ramesh Singh",phone:"9000000001",cat:"Welding",district:"Patna",pin:"800001",status:"approved",tick:true,online:true,created:t,rating:4.7,rc:12,upi:"singh@upi"},
   {id:"s2",shop:"Saran Cement & Tiles",owner:"Anil Kumar",phone:"9000000002",cat:"Cement & Tiles",district:"Saran (Chhapra)",pin:"841301",status:"approved",tick:true,online:true,created:t,rating:4.5,rc:30},
   {id:"s3",shop:"Mithila Plumbing",owner:"Sunil Jha",phone:"9000000003",cat:"Plumbing",district:"Patna",pin:"800020",status:"approved",tick:false,online:true,created:t,rating:4.0,rc:3},
   {id:"s4",shop:"Gaya Electricals",owner:"Pawan Das",phone:"9000000004",cat:"Electrical",district:"Gaya",pin:"823001",status:"pending",tick:false,online:false,created:t}];
  d.items=[
   {id:"i1",sellerId:"s1",name:"Iron Gate Welding (per sq ft)",cat:"Welding",price:350,unit:"feet",stock:true,desc:"गेट, ग्रिल, शेड — मौके पर नापकर",imgs:[],created:t-3e5},
   {id:"i2",sellerId:"s2",name:"Cement 50kg (UltraTech/Dalmia)",cat:"Cement & Tiles",price:410,unit:"bag",stock:true,desc:"होम डिलीवरी उपलब्ध",imgs:[],created:t-2e5},
   {id:"i3",sellerId:"s2",name:"Vitrified Tiles 2x2",cat:"Cement & Tiles",price:48,unit:"piece",stock:true,desc:"2x2 फ़ीट, कई डिज़ाइन",imgs:[],created:t-1e5},
   {id:"i4",sellerId:"s3",name:"Tap & Pipe Repair Visit",cat:"Plumbing",price:300,unit:"per visit",stock:true,desc:"लीकेज, नल, बाथरूम फिटिंग",imgs:[],created:t}];
  d.posts=[{id:"p1",userId:"demo",userName:"Rahul",phone:"9111111111",title:"Chhapra mein 2x2 tiles chahiye 400 piece",cat:"Cement & Tiles",desc:"घर के हॉल के लिए, लाइट कलर",budget:"₹20,000 - ₹25,000",timeline:"1 हफ्ते में",district:"Saran (Chhapra)",imgs:[],status:"open",replies:[],created:t-6e5}];
  return d}
let S=load()||seed();
function save(ev){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast("स्टोरेज भर गया — पुरानी फोटो हटाएं")}bc&&bc.postMessage(ev||{t:"sync"})}
function tx(fn){S=load()||S;const r=fn();save(r&&r.ev);return r}
function log(actor,name,act,detail){S.logs.unshift({id:uid("l"),actor,name,act,detail:detail||"",ts:now()});S.logs.length=Math.min(S.logs.length,500)}
const ses=()=>{try{return JSON.parse(sessionStorage.getItem(SESSK))}catch(e){return null}};
const me=()=>{const s=ses();if(!s)return null;return s.role==="user"?S.users.find(u=>u.id===s.id):s.role==="seller"?S.sellers.find(u=>u.id===s.id):s.role==="admin"?{id:"admin",name:"Admin"}:null};
const seller=id=>S.sellers.find(s=>s.id===id);
const userOf=id=>S.users.find(u=>u.id===id);

/* ---------- state ---------- */
const V={auth:null,tab:"home",q:"",cat:"",page:1,district:localStorage.getItem("wow_dist")||"Patna",cart:[],otp:null,postQ:"",postPage:1,sTab:"orders",aTab:"sellers",aFilter:"pending",lang:localStorage.getItem("wow_lang")||"hi-IN",sq:"",ordQ:"",ordD:""};
const T={};  // temp uploads

/* ---------- search / ranking ---------- */
function matchText(q,...f){q=q.toLowerCase().split(/\s+/).filter(Boolean);const h=f.join(" ").toLowerCase();return q.every(w=>h.includes(w))}
function listItems(){
  return S.items.map(i=>({i,s:seller(i.sellerId)})).filter(x=>x.s&&x.s.status==="approved"&&(V.district==="सभी"||x.s.district===V.district)&&(!V.cat||x.i.cat===V.cat)&&(!V.q||matchText(V.q,x.i.name,x.i.desc,x.i.cat,x.s.shop)))
   .sort((a,b)=>(b.s.tick-a.s.tick)||(b.s.online-a.s.online)||(b.i.created-a.i.created));
}
function vt(s){return s.tick?'<span class="vt">✔ WOW Verified</span>':""}
function contact(phone,name,ctx,otherId){
  const msg=encodeURIComponent("नमस्ते "+name+", WOW Hardware से: "+ctx+" | स्थान: "+(me()?.district||V.district));
  return `<div class="row"><a class="btn s n" href="tel:${esc(phone)}">📞 Call</a><a class="btn s wa" target="_blank" rel="noopener" href="https://wa.me/91${esc(phone)}?text=${msg}">WhatsApp</a>${otherId?`<button class="btn s g" onclick="A.chat('${otherId}','${esc(name).replace(/'/g,"")}','${esc(ctx).replace(/'/g,"")}')">💬 Message</button>`:""}</div>`}

/* ---------- views ---------- */
function render(){
  const app=$("#app"),s=ses();
  if(!s){app.innerHTML=V.auth?authView():landing();return}
  const m=me();if(!m){sessionStorage.removeItem(SESSK);return render()}
  app.innerHTML=s.role==="user"?userUI(m):s.role==="seller"?sellerUI(m):adminUI();
  if(s.role==="user"&&V.tab==="home")paintItems();
}
function shell(title,right,tabs,cur,body,fn){
  return `<div class="hdr"><div><b>WOW</b> ${title}</div><div class="sp"></div>${right}</div>
  ${noticeBar()}<div class="wrap">${body}</div>
  <div class="nav">${tabs.map(t=>`<button class="${cur===t[0]?"on":""}" onclick="${fn}('${t[0]}')"><span>${t[1]}</span>${t[2]}${t[3]?`<i class="bd">${t[3]}</i>`:""}</button>`).join("")}</div>`}
function noticeBar(){const n=S.notices[0];return n&&sessionStorage.getItem("seen_"+n.id)!=="1"?`<div class="wrap" style="padding-bottom:0"><div class="bn">📢 ${esc(n.text)} <button class="btn s g" onclick="A.seen('${n.id}')">ठीक</button></div></div>`:""}
function landing(){return `<div class="land"><div style="font-size:54px">🔨</div><h1>WOW <b>Hardware</b></h1><p>वाओ हार्डवेयर · बिहार के हर जिले के लिए</p>
 <p class="mut" style="color:#CBD5E1">अपना रोल चुनें / Choose your role</p>
 <button class="role o" onclick="A.auth('user')">👤 आप यूजर हैं / Customer</button>
 <button class="role" onclick="A.auth('seller')">🛠️ आप सेलर हैं / Seller & Mistri</button>
 <button class="role" onclick="A.auth('admin')">🔐 एडमिन / Super Admin</button>
 <p class="mut" style="color:#94A3B8;font-size:12px">डेमो: OTP स्क्रीन पर दिखेगा · Admin: admin / wow@12345</p></div>`}
function distOpts(sel,all){return (all?`<option>सभी</option>`:"")+DIST.map(d=>`<option ${d===sel?"selected":""}>${d}</option>`).join("")}
function authView(){
  const r=V.auth.role,mode=V.auth.mode,L={user:"यूजर",seller:"सेलर",admin:"एडमिन"}[r];
  let f="";
  if(r==="admin")f=`<input id="aid" placeholder="Admin ID"><div class="row" style="flex-wrap:nowrap"><input id="apw" type="password" placeholder="Password"><button class="btn s g" type="button" onclick="A.eye()">👁</button></div><button class="btn" style="width:100%" onclick="A.adminLogin()">लॉगिन</button><p style="text-align:center"><a href="#" onclick="A.fpForm();return false" style="color:var(--org)">पासवर्ड भूल गए?</a></p>`;
  else{
    if(mode==="signup"&&r==="user")f+=`<input id="nm" placeholder="पूरा नाम / Full Name"><label>Bihar जिला</label><select id="ds">${distOpts("Patna")}</select><textarea id="ad" rows="2" placeholder="पूरा पता (गांव/मोहल्ला, पिन)"></textarea><input id="lm" placeholder="Landmark"><div class="row"><button class="btn s g" onclick="A.gps()">📍 GPS लोकेशन</button><span id="gpst" class="mut"></span></div><label>प्रोफ़ाइल फोटो</label><input type="file" accept="image/*" onchange="A.img(this,'photo')"><div id="pv_photo" class="thumbs"></div>`;
    if(mode==="signup"&&r==="seller")f+=`<input id="shop" placeholder="दुकान / Business का नाम"><input id="own" placeholder="मालिक का नाम"><label>सर्विस कैटेगरी</label><select id="sc">${CATS.map(c=>`<option>${c}</option>`).join("")}</select><label>Bihar जिला</label><select id="ds">${distOpts("Patna")}</select><input id="pin" placeholder="Pin Code" maxlength="6" inputmode="numeric"><label>Aadhaar Card फोटो (ज़रूरी)</label><input type="file" accept="image/*" onchange="A.img(this,'aadhaar')"><div id="pv_aadhaar" class="thumbs"></div><label>PAN Card फोटो (ज़रूरी)</label><input type="file" accept="image/*" onchange="A.img(this,'pan')"><div id="pv_pan" class="thumbs"></div>`;
    if(V.otp)f=`<p>OTP भेजा गया: <b>+91 ${esc(V.mob)}</b></p><button class="btn s g" onclick="A.changeNo()">✏️ नंबर बदलें</button><input id="otp" placeholder="6 अंकों का OTP" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><button class="btn" style="width:100%" onclick="A.verify()">${mode==="signup"?"साइन-अप पूरा करें":"लॉगिन"}</button><div class="row" style="justify-content:space-between;margin-top:10px"><span class="mut" id="rst"></span><button class="btn s g" id="rsb" ${now()-V.otpAt<30000?"disabled":""} onclick="A.resend()">OTP दोबारा भेजें</button></div><div class="mut">OTP 5 मिनट तक मान्य है</div>`;
    else f+=`<input id="mob" placeholder="मोबाइल नंबर (10 अंक)" maxlength="10" inputmode="numeric"><button class="btn" style="width:100%" onclick="A.sendOtp()">OTP भेजें</button>`;
    if(!V.otp)f+=`<p class="mut" style="text-align:center">${mode==="signup"?"पहले से खाता है?":"नया हैं?"} <a href="#" onclick="A.mode('${mode==="signup"?"login":"signup"}');return false" style="color:var(--org)">${mode==="signup"?"लॉगिन":"साइन-अप"}</a></p>`}
  return `<div class="auth"><button class="btn s g" onclick="A.back()">← वापस</button><h2>${L} ${r==="admin"?"लॉगिन":mode==="signup"?"साइन-अप":"लॉगिन"}</h2><div class="card">${f}</div></div>`}

/* ---- USER ---- */
function userUI(u){
  const my=S.orders.filter(o=>o.userId===u.id);
  const tabs=[["home","🏠","होम"],["posts","📝","पोस्ट"],["cart","🛒","कार्ट",V.cart.length||""],["orders","📦","ऑर्डर",my.filter(o=>o.status!=="completed"&&o.status!=="rejected"&&o.status!=="cancelled").length||""],["profile","👤","प्रोफ़ाइल"]];
  const right=`<select onchange="A.dist(this.value)">${distOpts(V.district,true)}</select><button class="ib" onclick="A.tab('home');setTimeout(()=>$('#q')&&$('#q').focus(),50)">🔍</button><button class="ib" onclick="A.sahayak()">🎙️ Sahayak</button>`;
  let b="";
  if(V.tab==="home")b=homeView();else if(V.tab==="posts")b=postsView(u);else if(V.tab==="cart")b=cartView(u);else if(V.tab==="orders")b=ordersView(my);else b=profileView(u);
  return shell("Hardware",right,tabs,V.tab,b,"A.tab")}
function homeView(){
  const top=S.sellers.filter(s=>s.status==="approved"&&s.tick&&(V.district==="सभी"||s.district===V.district));
  return `<input id="q" placeholder="🔍 सामान, सर्विस या मिस्त्री खोजें…" value="${esc(V.q)}" oninput="A.search(this.value)">
  <div class="chips"><button class="chip ${V.cat?"":"on"}" onclick="A.cat('')">सभी</button>${CATS.map(c=>`<button class="chip ${V.cat===c?"on":""}" onclick="A.cat('${c}')">${CE[c]} ${c}</button>`).join("")}</div>
  ${top.length?`<h3>⭐ Top Verified Sellers</h3><div class="chips">${top.map(s=>`<div class="card" style="min-width:210px"><b>${esc(s.shop)}</b>${vt(s)}<div class="mut">${esc(s.cat)} · ${esc(s.district)}</div>${contact(s.phone,s.shop,"आपकी दुकान/सर्विस के बारे में",s.id)}</div>`).join("")}</div>`:""}
  <div class="card" style="background:var(--org);color:#fff"><b>📋 Parchi / फोटो से बुकिंग</b><div style="font-size:13px">टूटे सामान या हाथ की लिखी लिस्ट की फोटो डालें</div><button class="btn s n" style="margin-top:6px" onclick="A.parchi()">Parchi अपलोड करें</button></div>
  <div id="list"></div>`}
function paintItems(){
  const el=$("#list");if(!el)return;const all=listItems(),sl=all.slice(0,V.page*PAGE);
  el.innerHTML=!all.length?`<div class="card mut">इस जिले में अभी कुछ नहीं मिला। "सभी" जिला चुनें या पोस्ट बनाएं।</div>`:sl.map(({i,s})=>`<div class="card"><div class="row" style="flex-wrap:nowrap"><div style="width:96px;flex:none">${i.imgs[0]?`<img class="img" loading="lazy" src="${i.imgs[0]}" style="height:96px">`:`<div class="img" style="height:96px">${CE[i.cat]||"🔧"}</div>`}</div><div><h3>${esc(i.name)}</h3><div><b>${rs(i.price)}</b> <span class="mut">/ ${esc(i.unit)}</span> ${i.stock?"":'<span class="tag">स्टॉक खत्म</span>'}</div><div class="mut">${esc(s.shop)}${vt(s)} · ${esc(s.district)} ${s.rating?"⭐"+s.rating:""}</div><div class="mut">${esc(i.desc)}</div></div></div>
  ${contact(s.phone,s.shop,i.name,s.id)}<div class="row" style="margin-top:6px"><button class="btn s" ${i.stock?"":"disabled"} onclick="A.add('${i.id}')">🛒 कार्ट में</button><button class="btn s ok" ${i.stock?"":"disabled"} onclick="A.add('${i.id}',1)">अभी बुक करें</button></div></div>`).join("")+(all.length>sl.length?`<button class="btn g" style="width:100%" onclick="V.page++;paintItems()">और दिखाएं (${all.length-sl.length})</button>`:"")}
function postsView(u){
  const all=S.posts.filter(p=>p.status!=="removed"&&(V.district==="सभी"||p.district===V.district||p.userId===u.id)&&(!V.postQ||matchText(V.postQ,p.title,p.desc,p.cat,p.district))).sort((a,b)=>b.created-a.created);
  const sl=all.slice(0,V.postPage*10);
  return `<div class="row"><input id="pq" style="flex:1" placeholder="🔍 पोस्ट खोजें (कीवर्ड/कैटेगरी/जिला)" value="${esc(V.postQ)}" oninput="A.postSearch(this.value)"><button class="btn" onclick="A.postForm()">+ पोस्ट बनाएं</button></div>
  <div id="plist">${sl.map(p=>postCard(p,u)).join("")||'<div class="card mut">कोई पोस्ट नहीं मिली</div>'}${all.length>sl.length?`<button class="btn g" style="width:100%" onclick="V.postPage++;render()">और दिखाएं</button>`:""}</div>`}
function postCard(p,u){
  const mine=u&&p.userId===u.id;
  return `<div class="card"><h3>${esc(p.title)}</h3><span class="tag">${esc(p.cat)}</span> <span class="tag">${esc(p.district)}</span> ${p.status==="fulfilled"?'<span class="tag" style="background:#DCFCE7;color:#166534">✔ पूरा</span>':""}
  <p>${esc(p.desc)}</p><div class="mut">💰 ${esc(p.budget||"—")} · ⏱ ${esc(p.timeline||"—")} · ${ago(p.created)} · ${esc(p.userName)}</div>
  ${p.imgs?.length?`<div class="thumbs">${p.imgs.map(x=>`<img loading="lazy" src="${x}">`).join("")}</div>`:""}
  ${mine?`<div class="row"><button class="btn s g" onclick="A.postForm('${p.id}')">✏️ Edit</button>${p.status==="open"?`<button class="btn s ok" onclick="A.postDone('${p.id}')">पूरा हुआ</button>`:""}<button class="btn s bad" onclick="A.postDel('${p.id}')">हटाएं</button></div>`:""}
  ${(p.replies||[]).length?`<b>Seller जवाब (${p.replies.length})</b>${p.replies.map(r=>{const s=seller(r.sellerId)||{};return `<div class="card" style="background:#F8FAFC"><b>${esc(r.name)}</b>${vt(s)} · ${r.price?rs(r.price):""}<div>${esc(r.msg)}</div>${mine?contact(s.phone||"",r.name,"आपके पोस्ट '"+p.title+"' पर",r.sellerId):""}</div>`}).join("")}`:""}</div>`}
function cartView(u){
  if(!V.cart.length)return `<div class="card mut">कार्ट खाली है</div>`;
  const rows=V.cart.map((c,ix)=>{const i=S.items.find(x=>x.id===c.id);return i?`<div class="card row" style="justify-content:space-between"><div><b>${esc(i.name)}</b><div class="mut">${rs(i.price)} / ${esc(i.unit)}</div></div><div class="row"><button class="btn s g" onclick="A.qty(${ix},-1)">−</button><b>${c.q}</b><button class="btn s g" onclick="A.qty(${ix},1)">+</button></div></div>`:""}).join("");
  const tot=V.cart.reduce((a,c)=>{const i=S.items.find(x=>x.id===c.id);return a+(i?i.price*c.q:0)},0)+Number(S.settings.deliveryFee||0);
  return rows+`<div class="card"><b>कुल: ${rs(tot)}</b> <span class="mut">(डिलीवरी ${rs(S.settings.deliveryFee)})</span><label>डिलीवरी पता</label><select id="adr">${addrs(u).map(a=>`<option value="${a.id}" ${a.id===defId(u)?"selected":""}>${esc(a.label)} — ${esc(a.address)}, ${esc(a.district)}</option>`).join("")}</select><label>भुगतान</label><select id="pay"><option value="COD">Cash on Delivery</option><option value="After">Pay After Service</option><option value="UPI">UPI</option></select><textarea id="note" rows="2" placeholder="नोट/वॉइस से बताया हुआ विवरण"></textarea><button class="btn ok" style="width:100%" onclick="A.checkout()">ऑर्डर कन्फर्म करें</button></div>`}
function prog(o){const ix=STEPS.findIndex(s=>s[0]===o.status);return `<div class="prog">${STEPS.map((s,k)=>`<div class="${k<=ix?"d":""}"><i></i>${s[1]}</div>`).join("")}</div>`}
function ordersView(my){
  return `<input id="tq" placeholder="Tracking ID खोजें (WOW-BR-…)" oninput="V.ordQ=this.value;render()" value="${esc(V.ordQ)}">`+(my.filter(o=>!V.ordQ||o.track.toLowerCase().includes(V.ordQ.toLowerCase())).sort((a,b)=>b.created-a.created).map(o=>{const s=seller(o.sellerId);
  return `<div class="card"><div class="row" style="justify-content:space-between"><b>${esc(o.track)}</b><span class="tag">${o.status}</span></div><div>${esc(o.title)} · ${rs(o.price)}</div>${["rejected","cancelled"].includes(o.status)?"":prog(o)}
  ${o.parchi?`<img class="img" src="${o.parchi}" style="height:90px;width:90px">`:""}
  ${["accepted","onway"].includes(o.status)?`<div class="bn">🔑 Start OTP: <b>${o.otpStart}</b> (काम शुरू होने पर सेलर को बताएं)</div>`:""}${o.status==="started"?`<div class="bn">🔑 Completion OTP: <b>${o.otpEnd}</b> (काम पसंद आने पर बताएं)</div>`:""}
  ${s?`<div class="mut">${esc(s.shop)}${vt(s)}</div>${contact(s.phone,s.shop,"Order "+o.track,s.id)}`:'<div class="mut">⏳ सेलर का इंतज़ार…</div>'}
  ${o.status==="pending"?`<button class="btn s bad" onclick="A.cancel('${o.id}')">रद्द करें</button>`:""}
  ${o.status==="completed"&&!o.rating?`<div class="row">रेटिंग: ${[1,2,3,4,5].map(n=>`<button class="btn s g" onclick="A.rate('${o.id}',${n})">${n}⭐</button>`).join("")}</div>`:o.rating?`<div>आपकी रेटिंग: ${o.rating}⭐</div>`:""}</div>`}).join("")||'<div class="card mut">अभी कोई ऑर्डर नहीं</div>')}
function profileView(u){
  return `<div class="card"><div class="row">${u.photo?`<img src="${u.photo}" style="width:64px;height:64px;border-radius:50%;object-fit:cover">`:"<div style='font-size:40px'>👤</div>"}<div><b>${esc(u.name)}</b><div class="mut">${esc(u.phone)}</div></div><button class="btn s g" onclick="A.numForm()">नंबर बदलें</button></div></div>
  <div class="card"><h3>प्रोफ़ाइल बदलें</h3><input id="nm" value="${esc(u.name)}"><label>जिला</label><select id="ds">${distOpts(u.district)}</select><textarea id="ad" rows="2">${esc(u.address)}</textarea><input id="lm" value="${esc(u.landmark||"")}" placeholder="Landmark"><label>फोटो बदलें</label><input type="file" accept="image/*" onchange="A.img(this,'photo')"><div id="pv_photo" class="thumbs"></div>
  <label>भाषा / Language (Sahayak आवाज़)</label><select id="lg"><option value="hi-IN" ${V.lang==="hi-IN"?"selected":""}>हिन्दी / Hinglish</option><option value="en-IN" ${V.lang==="en-IN"?"selected":""}>English</option></select>
  <label><input type="checkbox" id="nt" style="width:auto" ${u.notify!==false?"checked":""}> नोटिफिकेशन चालू</label><button class="btn" onclick="A.saveUser()">सेव</button></div>
  <div class="card"><h3>📍 मेरे पते</h3>${addrs(u).map(a=>`<div class="row" style="justify-content:space-between;margin:6px 0"><div><b>${esc(a.label)}</b>${defId(u)===a.id?' <span class="tag">डिफ़ॉल्ट</span>':""}<div class="mut">${esc(a.address)}, ${esc(a.district)}${a.landmark?" · "+esc(a.landmark):""}</div></div><div class="row">${defId(u)===a.id?"":`<button class="btn s g" onclick="A.addrDef('${a.id}')">डिफ़ॉल्ट</button>`}${addrs(u).length>1?`<button class="btn s bad" onclick="A.addrDel('${a.id}')">हटाएं</button>`:""}</div></div>`).join("")}<button class="btn s" onclick="A.addrForm()">+ नया पता</button></div>
  <div class="card"><h3>मदद / Support</h3><div class="mut">WOW Sahayak से पूछें या support@wowhardware.in (बदलें)</div><button class="btn s" onclick="A.sahayak()">🎙️ Sahayak खोलें</button></div><button class="btn g" style="width:100%;margin-bottom:8px" onclick="A.delForm()">🗑 खाता हटाएं</button>
  <button class="btn bad" style="width:100%" onclick="A.logout()">लॉगआउट</button>`}

/* ---- SELLER ---- */
function eligible(s,o){return s.status==="approved"&&s.online&&!o.sellerId&&o.status==="pending"&&!(o.rejectedBy||[]).includes(s.id)&&(o.target?o.target===s.id:(o.district===s.district&&(!o.cat||o.cat===s.cat)))}
function sellerUI(s){
  if(s.status==="pending")return shell("Seller",`<button class="ib" onclick="A.logout()">Logout</button>`,[],"","<div class='card'><h3>⏳ Admin Verification बाकी है</h3><p>आपके Aadhaar और PAN की जांच चल रही है। मंजूरी मिलने तक आप प्रोडक्ट/सर्विस पब्लिश या बुकिंग नहीं ले सकते।</p></div>");
  if(s.status==="rejected")return shell("Seller",`<button class="ib" onclick="A.logout()">Logout</button>`,[],"",`<div class="card"><h3>❌ KYC रिजेक्ट हुआ</h3><p>कारण: <b>${esc(s.rejectReason||"—")}</b></p><p class="mut">सही फोटो दोबारा अपलोड करें, फिर Admin दोबारा जाँच करेगा।</p><label>Aadhaar Card फोटो</label><input type="file" accept="image/*" onchange="A.img(this,'aadhaar')"><div id="pv_aadhaar" class="thumbs">${s.aadhaar?`<img src="${s.aadhaar}">`:""}</div><label>PAN Card फोटो</label><input type="file" accept="image/*" onchange="A.img(this,'pan')"><div id="pv_pan" class="thumbs">${s.pan?`<img src="${s.pan}">`:""}</div><button class="btn" style="width:100%" onclick="A.resubmit()">दोबारा जाँच के लिए भेजें</button></div>`);
  if(s.status==="suspended")return shell("Seller",`<button class="ib" onclick="A.logout()">Logout</button>`,[],"","<div class='card'><h3>🚫 खाता सस्पेंड है</h3><p>कृपया Admin से संपर्क करें।</p></div>");
  const pool=S.orders.filter(o=>eligible(s,o)),mine=S.orders.filter(o=>o.sellerId===s.id);
  const tabs=[["orders","📦","बुकिंग",pool.length||""],["feed","📝","पोस्ट"],["items","🧰","प्रोडक्ट"],["profile","⚙️","सेटिंग"]];
  let b="";const t=V.sTab;
  if(t==="orders"){
    const earn=mine.filter(o=>o.status==="completed").reduce((a,o)=>a+o.price*(1-S.settings.commission/100),0);
    b=`<div class="card"><b>${esc(s.shop)}</b>${vt(s)} <span class="mut">${s.online?"🟢 Online":"⚪ Offline"}</span><div>💰 कमाई (कमीशन ${S.settings.commission}% के बाद): <b>${rs(Math.round(earn))}</b></div></div>
    <h3>🔔 नई बुकिंग</h3>${pool.map(o=>`<div class="card" style="border:2px solid var(--org)"><b>${esc(o.track)}</b> · ${esc(o.title)}<div class="mut">${esc(o.district)} · ${esc(o.address||"")} · ${rs(o.price)}</div>${o.parchi?`<img class="img" src="${o.parchi}" style="width:90px;height:90px">`:""}<div class="mut">${esc(o.note||"")}</div><div class="row"><button class="btn ok" onclick="A.accept('${o.id}')">✔ Accept</button><button class="btn bad" onclick="A.reject('${o.id}')">✖ Reject</button></div></div>`).join("")||'<div class="card mut">अभी कोई नई बुकिंग नहीं</div>'}
    <h3>मेरी बुकिंग</h3>${mine.sort((a,b)=>b.created-a.created).map(o=>{const u=userOf(o.userId)||{};return `<div class="card"><b>${esc(o.track)}</b> <span class="tag">${o.status}</span><div>${esc(o.title)} · ${rs(o.price)}</div><div class="mut">${esc(u.name||"")} · ${esc(o.address||"")}</div>${prog(o)}${u.phone?contact(u.phone,u.name,"Order "+o.track,u.id):""}${sellerActs(o)}</div>`}).join("")||'<div class="card mut">—</div>'}`}
  else if(t==="feed")b=`<input id="sq" placeholder="🔍 यूजर पोस्ट खोजें" value="${esc(V.sq)}" oninput="A.sfeed(this.value)"><div id="sfeed">${feedHtml(s)}</div>`;
  else if(t==="items")b=`<button class="btn" onclick="A.itemForm()">+ नया प्रोडक्ट / सर्विस</button><div style="height:8px"></div>`+S.items.filter(i=>i.sellerId===s.id).map(i=>`<div class="card"><h3>${esc(i.name)}</h3><div>${rs(i.price)} / ${esc(i.unit)} · ${i.stock?"✔ स्टॉक में":"❌ खत्म"}</div><div class="thumbs">${i.imgs.map(x=>`<img src="${x}">`).join("")}</div><div class="row"><button class="btn s g" onclick="A.itemForm('${i.id}')">Edit</button><button class="btn s" onclick="A.stock('${i.id}')">Stock टॉगल</button><button class="btn s bad" onclick="A.itemDel('${i.id}')">हटाएं</button></div></div>`).join("");
  else b=`<div class="card"><h3>${esc(s.shop)}${vt(s)}</h3><label>दुकान का नाम</label><input id="shop" value="${esc(s.shop)}"><label>मोबाइल</label><div class="row"><b>${esc(s.phone)}</b><button class="btn s g" onclick="A.numForm()">नंबर बदलें</button></div><label>सर्विस जिला</label><select id="ds">${distOpts(s.district)}</select><label>Pin Codes (कॉमा से)</label><input id="pin" value="${esc(s.pin||"")}"><label>UPI / Bank पेआउट</label><input id="upi" value="${esc(s.upi||"")}"><label>दुकान फोटो</label><input type="file" accept="image/*" onchange="A.img(this,'photo')"><div id="pv_photo" class="thumbs">${s.photo?`<img src="${s.photo}">`:""}</div>
  <label><input type="checkbox" id="on" style="width:auto" ${s.online?"checked":""}> Online (बुकिंग लें)</label><label><input type="checkbox" id="snd" style="width:auto" ${s.sound!==false?"checked":""}> अलर्ट साउंड</label><button class="btn" onclick="A.saveSeller()">सेव</button></div><button class="btn g" style="width:100%;margin-bottom:8px" onclick="A.delForm()">🗑 खाता हटाएं</button><button class="btn bad" style="width:100%" onclick="A.logout()">लॉगआउट</button>`;
  return shell("Seller",`<button class="ib" onclick="A.sTab('orders')">${s.online?"🟢":"⚪"}</button>`,tabs,V.sTab,b,"A.sTab")}
function sellerActs(o){
  if(o.status==="accepted")return `<button class="btn s" onclick="A.step('${o.id}','onway')">🚗 रास्ते में हूँ</button>`;
  if(o.status==="onway")return `<div class="row"><input id="otp_${o.id}" placeholder="Start OTP" maxlength="4" style="flex:1"><button class="btn s ok" onclick="A.otp('${o.id}','started')">काम शुरू</button></div>`;
  if(o.status==="started")return `<div class="row"><input id="otp_${o.id}" placeholder="Completion OTP" maxlength="4" style="flex:1"><button class="btn s ok" onclick="A.otp('${o.id}','completed')">पूरा करें</button></div>`;
  if(o.status==="completed")return `<button class="btn s n" onclick="A.bill('${o.id}')">🧾 डिजिटल बिल</button>`;return ""}
function feedHtml(s){
  const l=S.posts.filter(p=>p.status==="open"&&(p.cat===s.cat||!p.cat)&&p.district===s.district&&(!V.sq||matchText(V.sq,p.title,p.desc,p.cat))).sort((a,b)=>b.created-a.created).slice(0,30);
  return l.map(p=>{const u=userOf(p.userId)||{phone:p.phone};return `<div class="card"><h3>${esc(p.title)}</h3><span class="tag">${esc(p.cat)}</span><p>${esc(p.desc)}</p><div class="mut">💰 ${esc(p.budget||"—")} · ⏱ ${esc(p.timeline||"—")} · ${esc(p.userName)}</div>${p.phone?contact(p.phone,p.userName,"आपका पोस्ट: "+p.title,p.userId):""}<div class="row" style="margin-top:6px"><button class="btn s" onclick="A.quote('${p.id}')">💬 Quote भेजें</button></div></div>`}).join("")||'<div class="card mut">आपकी कैटेगरी/जिले में कोई पोस्ट नहीं</div>'}

/* ---- ADMIN ---- */
function adminUI(){
  const pend=S.sellers.filter(s=>s.status==="pending").length;
  const tabs=[["sellers","🪪","KYC",pend||""],["activity","🕵️","Activity"],["posts","📝","पोस्ट"],["orders","📦","ऑर्डर"],["settings","⚙️","सेटिंग"]];
  let b="";const t=V.aTab;
  if(t==="sellers"){b=`<div class="chips">${["pending","approved","rejected","suspended","all"].map(f=>`<button class="chip ${V.aFilter===f?"on":""}" onclick="V.aFilter='${f}';render()">${f}</button>`).join("")}</div>`+S.sellers.filter(s=>V.aFilter==="all"||s.status===V.aFilter).map(s=>`<div class="card"><h3>${esc(s.shop)}${vt(s)}</h3><div class="mut">${esc(s.owner)} · ${esc(s.phone)} · ${esc(s.cat)} · ${esc(s.district)} ${esc(s.pin||"")}</div><span class="tag">${s.status}</span>${s.status==="rejected"&&s.rejectReason?`<div class="mut">कारण: ${esc(s.rejectReason)}</div>`:""}${s.aadhaar||s.pan?`<div class="thumbs">${s.aadhaar?`<a href="${s.aadhaar}" target="_blank"><img src="${s.aadhaar}"></a>`:""}${s.pan?`<a href="${s.pan}" target="_blank"><img src="${s.pan}"></a>`:""}</div><div class="mut">Aadhaar / PAN (टैप कर बड़ा देखें)</div>`:""}
    <div class="row">${s.status!=="approved"?`<button class="btn s ok" onclick="A.sellerSet('${s.id}','status','approved')">✔ Verify & Approve</button>`:""}<button class="btn s" onclick="A.sellerSet('${s.id}','tick',${!s.tick})">${s.tick?"Tick हटाएं":"✔ WOW Verified Tick दें"}</button>${s.status!=="suspended"?`<button class="btn s bad" onclick="A.sellerSet('${s.id}','status','suspended')">Suspend</button>`:""}${s.status==="pending"?`<button class="btn s bad" onclick="A.rejForm('${s.id}')">Reject</button>`:""}</div></div>`).join("")||'<div class="card mut">कोई सेलर नहीं</div>'}
  else if(t==="activity"){const f=V.aSel||"";b=`<select onchange="V.aSel=this.value;render()"><option value="">सभी सेलर</option>${S.sellers.map(s=>`<option value="${s.id}" ${f===s.id?"selected":""}>${esc(s.shop)}</option>`).join("")}</select>
    <h3>सेलर प्रोडक्ट</h3>${S.items.filter(i=>!f||i.sellerId===f).map(i=>`<div class="card row" style="justify-content:space-between"><div><b>${esc(i.name)}</b><div class="mut">${rs(i.price)}/${esc(i.unit)} · ${esc((seller(i.sellerId)||{}).shop)}</div></div><button class="btn s bad" onclick="A.adminItemDel('${i.id}')">हटाएं</button></div>`).join("")}
    <h3>Audit Log</h3><div class="card"><table>${S.logs.filter(l=>!f||l.actor===f).slice(0,80).map(l=>`<tr><td>${ago(l.ts)}</td><td>${esc(l.name)}</td><td>${esc(l.act)} ${esc(l.detail)}</td></tr>`).join("")||"<tr><td>कोई गतिविधि नहीं</td></tr>"}</table></div>`}
  else if(t==="posts")b=`<input placeholder="🔍 पोस्ट खोजें" value="${esc(V.postQ)}" oninput="V.postQ=this.value;debounceRender()">`+S.posts.filter(p=>p.status!=="removed"&&(!V.postQ||matchText(V.postQ,p.title,p.desc,p.district))).map(p=>`<div class="card"><b>${esc(p.title)}</b><div class="mut">${esc(p.district)} · ${esc(p.userName)} · ${p.replies.length} जवाब</div><button class="btn s bad" onclick="A.postRemove('${p.id}')">Spam/हटाएं</button></div>`).join("");
  else if(t==="orders")b=`<div class="row"><input id="oq" style="flex:1" placeholder="Tracking ID" value="${esc(V.ordQ)}" oninput="V.ordQ=this.value;debounceRender()"><select onchange="V.ordD=this.value=='सभी'?'':this.value;render()">${distOpts(V.ordD||"सभी",true)}</select></div>`+S.orders.filter(o=>(!V.ordQ||o.track.toLowerCase().includes(V.ordQ.toLowerCase()))&&(!V.ordD||o.district===V.ordD)).sort((a,b)=>b.created-a.created).slice(0,60).map(o=>`<div class="card"><b>${esc(o.track)}</b> <span class="tag">${o.status}</span><div>${esc(o.title)} · ${esc(o.district)}</div><div class="mut">सेलर: ${esc((seller(o.sellerId)||{}).shop||"—")}</div>${["pending","accepted","onway"].includes(o.status)?`<button class="btn s g" onclick="A.reassign('${o.id}')">फिर से भेजें (Reassign)</button>`:""}</div>`).join("");
  else b=`<div class="card"><h3>Broadcast नोटिफिकेशन</h3><textarea id="bc" rows="2" placeholder="सभी यूजर/सेलर को संदेश"></textarea><button class="btn" onclick="A.broadcast()">भेजें</button></div>
  <div class="card"><h3>प्लेटफ़ॉर्म नियम</h3><label>कमीशन %</label><input id="cm" type="number" value="${S.settings.commission}"><label>डिलीवरी फीस ₹</label><input id="df" type="number" value="${S.settings.deliveryFee}"><button class="btn" onclick="A.saveRules()">सेव</button></div>
  <div class="card"><h3>Admin क्रेडेंशियल</h3><input id="nid" value="${esc(S.settings.adminId)}"><label>रजिस्टर्ड मोबाइल (पासवर्ड रीसेट OTP के लिए)</label><input id="nph" inputmode="numeric" maxlength="10" value="${esc(S.settings.adminPhone||"9000000000")}"><input id="npw" type="password" placeholder="नया पासवर्ड (6+ अक्षर)"><button class="btn" onclick="A.saveAdmin()">अपडेट</button></div>
  <div class="card"><h3>Bihar जिले (${DIST.length})</h3><div class="mut">${DIST.join(", ")}</div></div><button class="btn bad" style="width:100%" onclick="A.logout()">लॉगआउट</button>`;
  return shell("Admin",`<span class="mut" style="color:#CBD5E1">Super Admin</span>`,tabs,V.aTab,b,"A.aTab")}
const debounceRender=debounce(()=>{const a=document.activeElement,id=a&&a.id,p=a&&a.selectionStart;render();const e=id&&document.getElementById(id);if(e){e.focus();try{e.setSelectionRange(p,p)}catch(x){}}},350);

/* ---------- Sahayak (voice assistant) ---------- */
const SH={log:[{r:"b",t:"नमस्ते! मैं WOW Sahayak हूँ। बताइए, कौन सा सामान या मिस्त्री चाहिए? जैसे: \"Patna में गेट के लिए वेल्डिंग मिस्त्री चाहिए\""}],speak:true,rec:null};
function detectCat(q){q=q.toLowerCase();let best=null,n=0;for(const c in KW){const k=KW[c].filter(w=>q.includes(w)).length;if(k>n){n=k;best=c}}return best}
function sahayakAnswer(q){
  const l=q.toLowerCase(),cat=detectCat(q),dist=DIST.find(d=>l.includes(d.split(" ")[0].toLowerCase()))||(/chhapra|छपरा/.test(l)?"Saran (Chhapra)":/hajipur|हाजीपुर/.test(l)?"Vaishali (Hajipur)":/ara\b|आरा/.test(l)?"Bhojpur (Ara)":V.district);
  if(/post|पोस्ट|requirement|likh|लिख/.test(l)){V.draft={title:q.slice(0,80),cat:cat||CATS[0],district:dist};return{t:"मैंने आपके लिए पोस्ट का ड्राफ्ट तैयार किया है — कैटेगरी: "+(cat||"चुन लें")+", जिला: "+dist+". टाइटल, बजट और समय जोड़कर पोस्ट कर दें।",act:`<button class="btn s" onclick="closeSheet();A.tab('posts');A.postForm()">पोस्ट बनाएं</button>`}}
  const its=S.items.map(i=>({i,s:seller(i.sellerId)})).filter(x=>x.s&&x.s.status==="approved"&&(x.s.district===dist)&&((cat&&x.i.cat===cat)||matchText(q.replace(/[^\w\u0900-\u097F ]/g,""),x.i.name))).sort((a,b)=>b.s.tick-a.s.tick).slice(0,3);
  const ps=S.posts.filter(p=>p.status==="open"&&p.district===dist&&cat&&p.cat===cat).slice(0,2);
  if(!its.length&&!ps.length)return{t:dist+" में अभी मुझे कोई मैच नहीं मिला। आप अपना रिक्वायरमेंट पोस्ट कर सकते हैं — सेलर खुद आपसे संपर्क करेंगे।",act:`<button class="btn s" onclick="closeSheet();A.tab('posts');A.postForm()">पोस्ट बनाएं</button>`};
  let t=dist+" में "+its.length+" विकल्प मिले"+(/rate|रेट|price|कीमत|kitna|कितना/.test(l)?" (रेट सहित)":"")+": "+its.map(x=>x.i.name+" — "+x.i.price+" रुपये प्रति "+x.i.unit+", "+x.s.shop+(x.s.tick?" (WOW Verified)":"")).join("; ")+".";
  return{t,act:its.map(x=>`<div class="card" style="margin:4px 0"><b>${esc(x.i.name)}</b> ${rs(x.i.price)}/${esc(x.i.unit)}${vt(x.s)}${contact(x.s.phone,x.s.shop,x.i.name,x.s.id)}<button class="btn s ok" onclick="closeSheet();A.add('${x.i.id}',1)">बुक करें</button></div>`).join("")+ps.map(p=>`<div class="mut">📝 ${esc(p.title)}</div>`).join("")}}
function speak(t){if(!SH.speak||!("speechSynthesis" in window))return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=V.lang;u.rate=.95;const vs=speechSynthesis.getVoices().filter(v=>v.lang.startsWith(V.lang.slice(0,2)));const v=vs.find(x=>/google|neural|natural|online/i.test(x.name))||vs[0];if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}}
function shHtml(){return `<div class="row" style="justify-content:space-between"><h3 style="margin:0">🎙️ WOW Sahayak</h3><div class="row"><button class="btn s g" onclick="SH.speak=!SH.speak;speechSynthesis&&speechSynthesis.cancel();A.sahayak()">${SH.speak?"🔊":"🔇"}</button><button class="btn s g" onclick="closeSheet()">✕</button></div></div><div id="shlog" style="max-height:48vh;overflow:auto;margin:8px 0">${SH.log.map(m=>`<div class="msg ${m.r==="u"?"me":"ot"}">${esc(m.t)}${m.act||""}</div>`).join("")}</div><div class="row"><input id="shin" style="flex:1" placeholder="यहाँ लिखें या 🎤 दबाएं" onkeydown="if(event.key==='Enter')A.shSend()"><button class="btn" onclick="A.mic()">🎤</button><button class="btn n" onclick="A.shSend()">➤</button></div>`}

/* ---------- actions ---------- */
const gen=()=>String(100000+Math.floor(Math.random()*900000));
const addrs=u=>u.addrs&&u.addrs.length?u.addrs:[{id:"a0",label:"घर",district:u.district,address:u.address,landmark:u.landmark||""}];
const defId=u=>u.defAddr||addrs(u)[0].id;
const A={
 seen:id=>{sessionStorage.setItem("seen_"+id,"1");render()},
 auth:r=>{V.auth={role:r,mode:r==="admin"?"login":"login"};V.otp=null;Object.keys(T).forEach(k=>delete T[k]);render()},
 back:()=>{V.auth=null;V.otp=null;render()},
 mode:m=>{V.auth.mode=m;V.otp=null;render()},
 img:safe(async(inp,key)=>{const f=inp.files[0];if(!f)return;toast("फोटो कंप्रेस हो रही है…");const d=await compress(f);T[key]=d;const p=$("#pv_"+key);if(p)p.innerHTML=`<img src="${d}">`;toast("फोटो तैयार ✔ ("+Math.round(d.length*.75/1024)+" KB)")}),
 imgs:safe(async(inp,key)=>{T[key]=T[key]||[];for(const f of [...inp.files].slice(0,4)){T[key].push(await compress(f,900))}const p=$("#pv_"+key);if(p)p.innerHTML=T[key].map(x=>`<img src="${x}">`).join("")}),
 gps:()=>{if(!navigator.geolocation)return toast("GPS उपलब्ध नहीं");navigator.geolocation.getCurrentPosition(p=>{T.gps={lat:p.coords.latitude,lng:p.coords.longitude};$("#gpst").textContent="✔ "+T.gps.lat.toFixed(4)+", "+T.gps.lng.toFixed(4)},()=>toast("लोकेशन की अनुमति दें"))},
 sendOtp:safe(()=>{const m=val("mob");if(!/^[6-9]\d{9}$/.test(m))return toast("सही 10 अंकों का मोबाइल नंबर डालें");
   if(V.auth.mode==="signup"){const r=V.auth.role;if(r==="user"&&(!val("nm")||!val("ad")))return toast("नाम और पता भरें");if(r==="seller"&&(!val("shop")||!val("own")||!/^\d{6}$/.test(val("pin"))))return toast("दुकान, मालिक और 6 अंकों का पिन भरें");if(r==="seller"&&(!T.aadhaar||!T.pan))return toast("Aadhaar और PAN दोनों की फोटो ज़रूरी है")}
   S=load()||S;const L=V.auth.role==="user"?S.users:S.sellers,ex=L.find(x=>x.phone===m);if(V.auth.mode==="login"&&!ex)return toast("यह नंबर रजिस्टर्ड नहीं है — पहले साइन-अप करें");if(V.auth.mode==="signup"&&ex)return toast("यह नंबर पहले से रजिस्टर्ड है — लॉगिन करें");
   V.otp=gen();V.otpAt=now();V.tries=0;V.resends=0;V.mob=m;V.form=A.snap();toast("डेमो OTP: "+V.otp+" (प्रोडक्शन में SMS आएगा)");render();A.tick()}),
 changeNo:()=>{V.otp=null;clearInterval(V.tm);render();A.restore()},
 resend:safe(()=>{const left=30-Math.floor((now()-V.otpAt)/1000);if(left>0)return toast(left+" सेकंड बाद दोबारा भेजें");if((V.resends||0)>=5)return toast("बहुत बार OTP मँगाया — कुछ देर बाद कोशिश करें");V.resends=(V.resends||0)+1;V.otp=gen();V.otpAt=now();V.tries=0;toast("नया डेमो OTP: "+V.otp);render();A.tick()}),
 tick:()=>{clearInterval(V.tm);const f=()=>{const b=$("#rsb"),t=$("#rst");if(!b){clearInterval(V.tm);return}const left=Math.max(0,30-Math.floor((now()-V.otpAt)/1000));b.disabled=left>0;if(t)t.textContent=left>0?"दोबारा भेजें "+left+" सेकंड में":"OTP नहीं मिला?"};f();V.tm=setInterval(f,1000)},
 snap:()=>{const o={};document.querySelectorAll("#app input:not([type=file]),#app select,#app textarea").forEach(e=>{if(e.id)o[e.id]=e.value});return o},
 restore:()=>{for(const k in V.form||{}){const e=document.getElementById(k);if(e&&k!=="otp")e.value=V.form[k]}for(const k of ["photo","aadhaar","pan"])if(T[k]&&$("#pv_"+k))$("#pv_"+k).innerHTML=`<img src="${T[k]}">`},
 verify:safe(()=>{if(now()-V.otpAt>300000)return toast("OTP की समय सीमा खत्म — नया OTP मँगाएँ");const c=val("otp");if(!/^\d{6}$/.test(c))return toast("6 अंकों का OTP डालें");if(c!==V.otp){V.tries=(V.tries||0)+1;if(V.tries>=5){V.otpAt=0;return toast("5 बार गलत OTP — नया OTP मँगाएँ")}return toast("OTP गलत है — "+(5-V.tries)+" कोशिश बाकी")}const r=V.auth.role,m=V.mob,F=V.form||{};
   tx(()=>{const list=r==="user"?S.users:S.sellers;let rec=list.find(x=>x.phone===m);
    if(V.auth.mode==="signup"){if(rec)return toast("यह नंबर पहले से रजिस्टर्ड है — लॉगिन करें");
     rec=r==="user"?{id:uid("u"),name:F.nm,phone:m,district:F.ds,address:F.ad,landmark:F.lm,gps:T.gps||null,photo:T.photo||"",created:now()}:{id:uid("s"),shop:F.shop,owner:F.own,phone:m,cat:F.sc,district:F.ds,pin:F.pin,aadhaar:T.aadhaar,pan:T.pan,status:"pending",tick:false,online:true,created:now()};
     list.push(rec);log(rec.id,rec.name||rec.shop,"साइन-अप",r)}
    else if(!rec)return toast("खाता नहीं मिला — पहले साइन-अप करें");
    sessionStorage.setItem(SESSK,JSON.stringify({role:r,id:rec.id}));if(r==="user"&&rec.district)V.district=rec.district;V.otp=null;V.auth=null;V.tab="home";V.sTab="orders"});
   if(ses()&&V.auth===null)toast("स्वागत है! 🎉");render()}),
 adminLogin:safe(()=>{if(val("aid")===S.settings.adminId&&val("apw")===S.settings.adminPass){sessionStorage.setItem(SESSK,JSON.stringify({role:"admin",id:"admin"}));V.auth=null;render()}else toast("ID/Password गलत")}),
 logout:()=>{sessionStorage.removeItem(SESSK);V.auth=null;V.cart=[];render()},
 tab:t=>{V.tab=t;V.page=1;render()},sTab:t=>{V.sTab=t;render()},aTab:t=>{V.aTab=t;render()},
 dist:d=>{V.district=d;localStorage.setItem("wow_dist",d);V.page=1;V.tab==="home"?paintItems():render()},
 cat:c=>{V.cat=c;V.page=1;render()},
 search:debounce(q=>{V.q=q;V.page=1;paintItems()},350),
 postSearch:debounce(q=>{V.postQ=q;V.postPage=1;const a=$("#pq");render();const e=$("#pq");if(e){e.focus();e.setSelectionRange(q.length,q.length)}},350),
 sfeed:debounce(q=>{V.sq=q;const s=me();$("#sfeed").innerHTML=feedHtml(s)},350),
 add:safe((id,go)=>{const c=V.cart.find(x=>x.id===id);c?c.q++:V.cart.push({id,q:1});toast("कार्ट में जोड़ा ✔");if(go){V.tab="cart"}render()}),
 qty:(ix,d)=>{V.cart[ix].q+=d;if(V.cart[ix].q<1)V.cart.splice(ix,1);render()},
 checkout:safe(()=>{const u=me(),pay=val("pay"),note=val("note"),ad=addrs(u).find(x=>x.id===val("adr"))||addrs(u)[0];if(!V.cart.length)return;
   tx(()=>{const by={};V.cart.forEach(c=>{const i=S.items.find(x=>x.id===c.id);if(i)(by[i.sellerId]=by[i.sellerId]||[]).push({i,q:c.q})});
    for(const sid in by){const L=by[sid],price=L.reduce((a,x)=>a+x.i.price*x.q,0)+Number(S.settings.deliveryFee||0);
     S.orders.push({id:uid("o"),track:"WOW-BR-"+(S.seq++),userId:u.id,target:sid,sellerId:null,title:L.map(x=>x.i.name+" ×"+x.q).join(", "),price,district:ad.district,address:ad.address+(ad.landmark?" ("+ad.landmark+")":""),cat:L[0].i.cat,note,pay,status:"pending",otpStart:String(1000+Math.floor(Math.random()*9000)),otpEnd:String(1000+Math.floor(Math.random()*9000)),rejectedBy:[],created:now()})}
    log(u.id,u.name,"ऑर्डर किया","");return{ev:{t:"booking"}}});
   V.cart=[];V.tab="orders";toast("ऑर्डर भेज दिया गया ✔");render()}),
 parchi:()=>{T.parchi=null;sheet(`<h3>📋 Parchi / फोटो बुकिंग</h3><label>फोटो (टूटा सामान / हाथ की लिस्ट)</label><input type="file" accept="image/*" onchange="A.img(this,'parchi')"><div id="pv_parchi" class="thumbs"></div><label>पता</label><select id="adr">${addrs(me()).map(a=>`<option value="${a.id}" ${a.id===defId(me())?"selected":""}>${esc(a.label)} — ${esc(a.district)}</option>`).join("")}</select><label>कैटेगरी</label><select id="pc">${CATS.map(c=>`<option>${c}</option>`).join("")}</select><textarea id="pn" rows="3" placeholder="क्या चाहिए? (टाइप करें या कीबोर्ड 🎤 से बोलें)"></textarea><div class="row"><button class="btn ok" onclick="A.parchiGo()">बुकिंग भेजें</button><button class="btn g" onclick="closeSheet()">बंद</button></div>`)},
 parchiGo:safe(()=>{if(!T.parchi&&!val("pn"))return toast("फोटो या नोट डालें");const u=me(),ad=addrs(u).find(x=>x.id===val("adr"))||addrs(u)[0];
   tx(()=>{S.orders.push({id:uid("o"),track:"WOW-BR-"+(S.seq++),userId:u.id,target:null,sellerId:null,title:"Parchi बुकिंग — "+val("pc"),price:0,district:ad.district,address:ad.address+(ad.landmark?" ("+ad.landmark+")":""),cat:val("pc"),note:val("pn"),parchi:T.parchi||"",pay:"After",status:"pending",otpStart:String(1000+Math.floor(Math.random()*9000)),otpEnd:String(1000+Math.floor(Math.random()*9000)),rejectedBy:[],created:now()});return{ev:{t:"booking"}}});
   closeSheet();V.tab="orders";toast("बुकिंग भेजी गई ✔");render()}),
 cancel:safe(id=>{tx(()=>{const o=S.orders.find(x=>x.id===id);if(o&&o.status==="pending")o.status="cancelled"});render()}),
 rate:safe((id,n)=>{tx(()=>{const o=S.orders.find(x=>x.id===id);o.rating=n;const s=seller(o.sellerId);if(s){s.rc=(s.rc||0)+1;s.rating=Math.round(((s.rating||n)*(s.rc-1)+n)/s.rc*10)/10}});render()}),
 saveUser:safe(()=>{tx(()=>{const u=me();u.name=val("nm")||u.name;u.district=val("ds");u.address=val("ad");u.landmark=val("lm");if(T.photo)u.photo=T.photo;u.notify=$("#nt").checked;const L=[...addrs(u)],d=L.find(x=>x.id===defId(u));d.district=u.district;d.address=u.address;d.landmark=u.landmark;u.addrs=L});V.lang=val("lg");localStorage.setItem("wow_lang",V.lang);toast("सेव हो गया ✔");render()}),
 /* posts */
 postForm:id=>{const p=id?S.posts.find(x=>x.id===id):(V.draft||{});V.draft=null;T.pimgs=p.imgs?[...p.imgs]:[];sheet(`<h3>${id?"पोस्ट Edit":"अपना पोस्ट बनाएं"}</h3><input id="pt" placeholder="टाइटल (जैसे: 2x2 टाइल्स 400 पीस)" value="${esc(p.title||"")}"><label>कैटेगरी</label><select id="pcat">${CATS.map(c=>`<option ${c===p.cat?"selected":""}>${c}</option>`).join("")}</select><textarea id="pd" rows="3" placeholder="विस्तार से बताएं">${esc(p.desc||"")}</textarea><input id="pb" placeholder="बजट (₹ से ₹)" value="${esc(p.budget||"")}"><input id="ptl" placeholder="कब तक चाहिए" value="${esc(p.timeline||"")}"><label>जिला</label><select id="pds">${distOpts(p.district||V.district)}</select><label>फोटो (4 तक)</label><input type="file" multiple accept="image/*" onchange="A.imgs(this,'pimgs')"><div id="pv_pimgs" class="thumbs">${(T.pimgs).map(x=>`<img src="${x}">`).join("")}</div><div class="row"><button class="btn ok" onclick="A.postSave('${id||""}')">पोस्ट करें</button><button class="btn g" onclick="closeSheet()">बंद</button></div>`)},
 postSave:safe(id=>{if(!val("pt")||!val("pd"))return toast("टाइटल और विवरण भरें");const u=me();
   tx(()=>{const d={title:val("pt"),cat:val("pcat"),desc:val("pd"),budget:val("pb"),timeline:val("ptl"),district:val("pds"),imgs:T.pimgs||[]};
    if(id)Object.assign(S.posts.find(x=>x.id===id),d);else S.posts.push({id:uid("p"),userId:u.id,userName:u.name,phone:u.phone,status:"open",replies:[],created:now(),...d});return{ev:{t:"post"}}});
   closeSheet();toast("पोस्ट सेव ✔");render()}),
 postDone:safe(id=>{tx(()=>{S.posts.find(x=>x.id===id).status="fulfilled"});render()}),
 postDel:safe(id=>{if(!confirm("पोस्ट हटाएं?"))return;tx(()=>{S.posts=S.posts.filter(x=>x.id!==id)});render()}),
 quote:id=>sheet(`<h3>Quote भेजें</h3><input id="qp" type="number" placeholder="आपका रेट ₹"><textarea id="qm" rows="3" placeholder="संदेश / कब आ सकते हैं"></textarea><div class="row"><button class="btn ok" onclick="A.quoteGo('${id}')">भेजें</button><button class="btn g" onclick="closeSheet()">बंद</button></div>`),
 quoteGo:safe(id=>{const s=me();tx(()=>{const p=S.posts.find(x=>x.id===id);p.replies.push({sellerId:s.id,name:s.shop,price:Number(val("qp"))||0,msg:val("qm"),ts:now()});log(s.id,s.shop,"पोस्ट पर Quote",p.title);return{ev:{t:"post"}}});closeSheet();toast("Quote भेजा ✔");render()}),
 /* seller */
 accept:safe(id=>{const s=me();let ok=false;tx(()=>{const o=S.orders.find(x=>x.id===id);if(o&&!o.sellerId&&o.status==="pending"){o.sellerId=s.id;o.status="accepted";ok=true;log(s.id,s.shop,"बुकिंग Accept",o.track)}return{ev:{t:"update"}}});toast(ok?"बुकिंग आपकी हुई ✔":"यह बुकिंग किसी और ने ले ली");render()}),
 reject:safe(id=>{const s=me();tx(()=>{const o=S.orders.find(x=>x.id===id);o.rejectedBy=[...(o.rejectedBy||[]),s.id];if(o.target===s.id)o.status="rejected";log(s.id,s.shop,"बुकिंग Reject",o.track);return{ev:{t:"update"}}});render()}),
 step:safe((id,st)=>{tx(()=>{S.orders.find(x=>x.id===id).status=st;return{ev:{t:"update"}}});render()}),
 otp:safe((id,st)=>{const o=S.orders.find(x=>x.id===id),v=val("otp_"+id);if(v!==(st==="started"?o.otpStart:o.otpEnd))return toast("OTP गलत है");tx(()=>{S.orders.find(x=>x.id===id).status=st;log(o.sellerId,(seller(o.sellerId)||{}).shop,"OTP verified → "+st,o.track);return{ev:{t:"update"}}});render()}),
 bill:id=>{const o=S.orders.find(x=>x.id===id),s=seller(o.sellerId),u=userOf(o.userId)||{},c=S.settings.commission;const w=window.open("","_blank");if(!w)return toast("पॉप-अप की अनुमति दें");w.document.write(`<title>Bill ${esc(o.track)}</title><body style="font-family:sans-serif;max-width:480px;margin:auto"><h2>WOW Hardware — बिल</h2><p>Tracking: <b>${esc(o.track)}</b><br>सेलर: ${esc(s.shop)} (${esc(s.phone)})<br>ग्राहक: ${esc(u.name)} · ${esc(o.address)}<br>तारीख: ${new Date().toLocaleDateString("en-IN")}</p><hr><p>${esc(o.title)}</p><h3>कुल: ₹${o.price}</h3><p>भुगतान: ${esc(o.pay)}</p><button onclick="print()">Print</button></body>`);w.document.close()},
 itemForm:id=>{const i=id?S.items.find(x=>x.id===id):{};T.iimgs=i.imgs?[...i.imgs]:[];sheet(`<h3>${id?"Edit":"नया"} प्रोडक्ट/सर्विस</h3><input id="in" placeholder="नाम" value="${esc(i.name||"")}"><label>कैटेगरी</label><select id="ic">${CATS.map(c=>`<option ${c===(i.cat||me().cat)?"selected":""}>${c}</option>`).join("")}</select><input id="ip" type="number" placeholder="कीमत ₹" value="${i.price||""}"><label>यूनिट</label><select id="iu">${["piece","kg","feet","bag","per visit"].map(u=>`<option ${u===i.unit?"selected":""}>${u}</option>`).join("")}</select><textarea id="id" rows="2" placeholder="विवरण">${esc(i.desc||"")}</textarea><input type="file" multiple accept="image/*" onchange="A.imgs(this,'iimgs')"><div id="pv_iimgs" class="thumbs">${T.iimgs.map(x=>`<img src="${x}">`).join("")}</div><div class="row"><button class="btn ok" onclick="A.itemSave('${id||""}')">सेव</button><button class="btn g" onclick="closeSheet()">बंद</button></div>`)},
 itemSave:safe(id=>{const s=me();if(s.status!=="approved")return toast("Admin वेरिफिकेशन के बाद ही पब्लिश कर सकते हैं");if(!val("in")||!(Number(val("ip"))>0))return toast("नाम और सही कीमत डालें");
   tx(()=>{const d={name:val("in"),cat:val("ic"),price:Number(val("ip")),unit:val("iu"),desc:val("id"),imgs:T.iimgs||[]};let old;if(id){const it=S.items.find(x=>x.id===id);old=it.price;Object.assign(it,d);log(s.id,s.shop,"प्रोडक्ट Edit",it.name+(old!==d.price?" (₹"+old+"→₹"+d.price+")":""))}else{S.items.push({id:uid("i"),sellerId:s.id,stock:true,created:now(),...d});log(s.id,s.shop,"प्रोडक्ट जोड़ा",d.name+" ₹"+d.price)}return{ev:{t:"item"}}});closeSheet();render()}),
 stock:safe(id=>{tx(()=>{const i=S.items.find(x=>x.id===id);i.stock=!i.stock;log(i.sellerId,me().shop,"Stock "+(i.stock?"ON":"OFF"),i.name)});render()}),
 itemDel:safe(id=>{if(!confirm("हटाएं?"))return;tx(()=>{const i=S.items.find(x=>x.id===id);log(i.sellerId,me().shop,"प्रोडक्ट हटाया",i.name);S.items=S.items.filter(x=>x.id!==id)});render()}),
 saveSeller:safe(()=>{tx(()=>{const s=me();Object.assign(s,{shop:val("shop")||s.shop,district:val("ds"),pin:val("pin"),upi:val("upi"),online:$("#on").checked,sound:$("#snd").checked});if(T.photo)s.photo=T.photo;log(s.id,s.shop,"प्रोफ़ाइल अपडेट","")});toast("सेव ✔");render()}),
 /* admin */
 sellerSet:safe((id,k,v)=>{tx(()=>{const s=seller(id);s[k]=v;if(k==="status"&&v==="approved")s.online=true;log("admin","Admin","Seller "+k+"="+v,s.shop)});render()}),
 sellerDel:safe(id=>{if(!confirm("रिजेक्ट करके हटाएं?"))return;tx(()=>{S.sellers=S.sellers.filter(x=>x.id!==id)});render()}),
 adminItemDel:safe(id=>{if(!confirm("लिस्टिंग हटाएं?"))return;tx(()=>{const i=S.items.find(x=>x.id===id);log("admin","Admin","लिस्टिंग हटाई",i.name);S.items=S.items.filter(x=>x.id!==id)});render()}),
 postRemove:safe(id=>{tx(()=>{S.posts.find(x=>x.id===id).status="removed";log("admin","Admin","पोस्ट हटाई",id)});render()}),
 reassign:safe(id=>{tx(()=>{const o=S.orders.find(x=>x.id===id);o.sellerId=null;o.target=null;o.status="pending";o.rejectedBy=[];log("admin","Admin","Reassign",o.track);return{ev:{t:"booking"}}});toast("ऑर्डर फिर से सेलर्स को भेजा");render()}),
 broadcast:safe(()=>{if(!val("bc"))return;tx(()=>{S.notices.unshift({id:uid("n"),text:val("bc"),ts:now()});S.notices.length=Math.min(S.notices.length,20);return{ev:{t:"notice"}}});toast("भेज दिया ✔");render()}),
 saveRules:safe(()=>{tx(()=>{S.settings.commission=Number(val("cm"))||0;S.settings.deliveryFee=Number(val("df"))||0});toast("सेव ✔")}),
 saveAdmin:safe(()=>{if(val("npw")&&val("npw").length<6)return toast("पासवर्ड कम से कम 6 अक्षर");if(val("nph")&&!/^[6-9]\d{9}$/.test(val("nph")))return toast("सही मोबाइल डालें");tx(()=>{if(val("nph"))S.settings.adminPhone=val("nph");S.settings.adminId=val("nid")||S.settings.adminId;if(val("npw"))S.settings.adminPass=val("npw")});toast("अपडेट ✔")}),
 numPaint:()=>{if(!V.nOtp)sheet(`<h3>मोबाइल नंबर बदलें</h3><label>नया 10 अंकों का नंबर</label><input id="nn" inputmode="numeric" maxlength="10" placeholder="नया मोबाइल नंबर" value="${esc(V.nNo||"")}"><div class="row"><button class="btn" onclick="A.numSend()">OTP भेजें</button><button class="btn g" onclick="closeSheet()">बंद</button></div>`);else{sheet(`<h3>नंबर वेरिफाई करें</h3><p>OTP भेजा गया: <b>+91 ${esc(V.nNo)}</b></p><button class="btn s g" onclick="A.numBack()">✏️ नंबर बदलें</button><input id="nv" placeholder="6 अंकों का OTP" inputmode="numeric" maxlength="6"><div class="row"><button class="btn ok" onclick="A.numVerify()">वेरिफाई करें</button><button class="btn g" onclick="closeSheet()">बंद</button></div><div class="row" style="justify-content:space-between;margin-top:10px"><span class="mut" id="rst"></span><button class="btn s g" id="rsb" ${now()-V.otpAt<30000?"disabled":""} onclick="A.numResend()">OTP दोबारा भेजें</button></div>`);A.tick()}},
 numForm:()=>{V.nOtp=null;V.nNo="";A.numPaint()},
 numBack:()=>{V.nOtp=null;clearInterval(V.tm);A.numPaint()},
 numSend:safe(()=>{const n=val("nn"),s=ses();S=load()||S;if(!/^[6-9]\d{9}$/.test(n))return toast("सही 10 अंकों का नंबर डालें");if(n===me().phone)return toast("यह आपका मौजूदा नंबर है");const L=s.role==="user"?S.users:S.sellers;if(L.some(x=>x.phone===n))return toast("यह नंबर पहले से किसी खाते में है");V.nNo=n;V.nOtp=gen();V.otpAt=now();V.tries=0;V.resends=0;toast("डेमो OTP: "+V.nOtp);A.numPaint()}),
 numResend:safe(()=>{const left=30-Math.floor((now()-V.otpAt)/1000);if(left>0)return toast(left+" सेकंड बाद दोबारा भेजें");if((V.resends||0)>=5)return toast("बहुत बार OTP मँगाया — कुछ देर बाद कोशिश करें");V.resends++;V.nOtp=gen();V.otpAt=now();V.tries=0;toast("नया डेमो OTP: "+V.nOtp);A.numPaint()}),
 numVerify:safe(()=>{if(now()-V.otpAt>300000)return toast("OTP की समय सीमा खत्म — दोबारा भेजें");const c=val("nv");if(!/^\d{6}$/.test(c))return toast("6 अंकों का OTP डालें");if(c!==V.nOtp){V.tries=(V.tries||0)+1;if(V.tries>=5){V.otpAt=0;return toast("5 बार गलत OTP — नया OTP मँगाएँ")}return toast("OTP गलत है — "+(5-V.tries)+" कोशिश बाकी")}
   let done=false;tx(()=>{const s=ses(),L=s.role==="user"?S.users:S.sellers;if(L.some(x=>x.phone===V.nNo&&x.id!==s.id))return;const m=L.find(x=>x.id===s.id),old=m.phone;m.phone=V.nNo;done=true;log(m.id,m.name||m.shop,"मोबाइल बदला",old+" → "+V.nNo)});
   V.nOtp=null;closeSheet();toast(done?"मोबाइल नंबर बदल गया ✔":"यह नंबर अब किसी और के पास है");render()}),
 eye:()=>{const e=$("#apw");if(e)e.type=e.type==="password"?"text":"password"},
 /* admin password reset (OTP to registered mobile) */
 fpForm:()=>{V.fp={stage:1};A.fpPaint()},
 fpPaint:()=>{const st=V.fp.stage,ph=S.settings.adminPhone||"9000000000",mk="XXXXXX"+ph.slice(-4);
   if(st===1)sheet(`<h3>पासवर्ड रीसेट</h3><p>रजिस्टर्ड मोबाइल <b>+91 ${mk}</b> पर OTP भेजा जाएगा।</p><div class="row"><button class="btn" onclick="A.fpSend()">OTP भेजें</button><button class="btn g" onclick="closeSheet()">बंद</button></div>`);
   else if(st===2){sheet(`<h3>OTP डालें</h3><p>+91 ${mk}</p><input id="fo" inputmode="numeric" maxlength="6" placeholder="6 अंकों का OTP"><div class="row"><button class="btn ok" onclick="A.fpVerify()">वेरिफाई</button><button class="btn g" onclick="closeSheet()">बंद</button></div><div class="row" style="justify-content:space-between;margin-top:10px"><span class="mut" id="rst"></span><button class="btn s g" id="rsb" ${now()-V.otpAt<30000?"disabled":""} onclick="A.fpResend()">OTP दोबारा भेजें</button></div>`);A.tick()}
   else sheet(`<h3>नया पासवर्ड</h3><input id="p1" type="password" placeholder="नया पासवर्ड (6+ अक्षर)"><input id="p2" type="password" placeholder="दोबारा लिखें"><div class="row"><button class="btn ok" onclick="A.fpSave()">सेव करें</button></div>`)},
 fpSend:safe(()=>{S=load()||S;V.fp.otp=gen();V.fp.stage=2;V.otpAt=now();V.tries=0;V.resends=0;toast("डेमो OTP: "+V.fp.otp);A.fpPaint()}),
 fpResend:safe(()=>{const left=30-Math.floor((now()-V.otpAt)/1000);if(left>0)return toast(left+" सेकंड बाद दोबारा भेजें");if((V.resends||0)>=5)return toast("बहुत बार OTP मँगाया — कुछ देर बाद कोशिश करें");V.resends++;V.fp.otp=gen();V.otpAt=now();V.tries=0;toast("नया डेमो OTP: "+V.fp.otp);A.fpPaint()}),
 fpVerify:safe(()=>{if(now()-V.otpAt>300000)return toast("OTP की समय सीमा खत्म — दोबारा भेजें");const c=val("fo");if(!/^\d{6}$/.test(c))return toast("6 अंकों का OTP डालें");if(c!==V.fp.otp){V.tries=(V.tries||0)+1;if(V.tries>=5){V.otpAt=0;return toast("5 बार गलत OTP — नया OTP मँगाएँ")}return toast("OTP गलत है — "+(5-V.tries)+" कोशिश बाकी")}V.fp.ok=true;V.fp.stage=3;clearInterval(V.tm);A.fpPaint()}),
 fpSave:safe(()=>{if(!V.fp||!V.fp.ok)return;const a=val("p1");if(a.length<6)return toast("पासवर्ड कम से कम 6 अक्षर");if(a!==val("p2"))return toast("दोनों पासवर्ड एक जैसे नहीं हैं");tx(()=>{S.settings.adminPass=a;log("admin","Admin","पासवर्ड रीसेट","OTP से")});V.fp=null;closeSheet();toast("पासवर्ड बदल गया — अब लॉगिन करें ✔")}),
 /* multiple addresses */
 addrForm:()=>sheet(`<h3>नया पता</h3><input id="al" placeholder="नाम (घर / दुकान / साइट)"><label>जिला</label><select id="ads">${distOpts(V.district==="सभी"?"Patna":V.district)}</select><textarea id="aa" rows="2" placeholder="पूरा पता"></textarea><input id="alm" placeholder="Landmark"><div class="row"><button class="btn ok" onclick="A.addrSave()">सेव</button><button class="btn g" onclick="closeSheet()">बंद</button></div>`),
 addrSave:safe(()=>{if(!val("al")||!val("aa"))return toast("नाम और पता भरें");tx(()=>{const u=me();u.addrs=[...addrs(u),{id:uid("a"),label:val("al"),district:val("ads"),address:val("aa"),landmark:val("alm")}]});closeSheet();toast("पता जुड़ गया ✔");render()}),
 addrDef:safe(id=>{tx(()=>{const u=me(),L=[...addrs(u)],a=L.find(x=>x.id===id);u.addrs=L;u.defAddr=id;u.district=a.district;u.address=a.address;u.landmark=a.landmark});render()}),
 addrDel:safe(id=>{tx(()=>{const u=me(),was=defId(u);u.addrs=addrs(u).filter(x=>x.id!==id);if(was===id){const d=u.addrs[0];u.defAddr=d.id;u.district=d.district;u.address=d.address;u.landmark=d.landmark}});render()}),
 /* delete account */
 delForm:()=>{const s=ses(),busy=S.orders.some(o=>(s.role==="user"?o.userId===s.id:o.sellerId===s.id)&&["accepted","onway","started"].includes(o.status));if(busy)return toast("पहले चल रहे ऑर्डर पूरे करें, फिर खाता हटाएं");sheet(`<h3>🗑 खाता हटाएं?</h3><p>आपकी प्रोफ़ाइल, ${s.role==="user"?"पोस्ट और पते":"प्रोडक्ट/सर्विस"} हमेशा के लिए हट जाएंगे। यह वापस नहीं हो सकता।</p><div class="row"><button class="btn bad" onclick="A.delGo()">हाँ, हमेशा के लिए हटाएं</button><button class="btn g" onclick="closeSheet()">रहने दें</button></div>`)},
 delGo:safe(()=>{const s=ses();tx(()=>{if(s.role==="user"){S.orders.forEach(o=>{if(o.userId===s.id&&o.status==="pending")o.status="cancelled"});S.posts=S.posts.filter(x=>x.userId!==s.id);S.users=S.users.filter(x=>x.id!==s.id)}else{S.items=S.items.filter(x=>x.sellerId!==s.id);S.orders.forEach(o=>{if(o.target===s.id&&o.status==="pending")o.status="cancelled"});S.sellers=S.sellers.filter(x=>x.id!==s.id)}log(s.id,"खाता","खाता हटाया",s.role)});closeSheet();A.logout();toast("आपका खाता हटा दिया गया")}),
 /* seller KYC reject / resubmit */
 rejForm:id=>sheet(`<h3>KYC रिजेक्ट</h3><textarea id="rr" rows="3" placeholder="कारण (जैसे: PAN फोटो साफ़ नहीं है)"></textarea><div class="row"><button class="btn bad" onclick="A.rejGo('${id}')">रिजेक्ट करें</button><button class="btn g" onclick="closeSheet()">बंद</button></div>`),
 rejGo:safe(id=>{if(!val("rr"))return toast("कारण लिखें — सेलर को दिखेगा");tx(()=>{const s=seller(id);s.status="rejected";s.rejectReason=val("rr");s.tick=false;log("admin","Admin","KYC रिजेक्ट",s.shop+": "+val("rr"))});closeSheet();render()}),
 resubmit:safe(()=>{const m=me(),a=T.aadhaar||m.aadhaar,p=T.pan||m.pan;if(!a||!p)return toast("Aadhaar और PAN दोनों की फोटो ज़रूरी है");tx(()=>{const s=me();s.aadhaar=a;s.pan=p;s.status="pending";s.rejectReason="";log(s.id,s.shop,"KYC दोबारा भेजा","")});delete T.aadhaar;delete T.pan;toast("दोबारा जाँच के लिए भेज दिया ✔");render()}),
 /* chat */
 chat:(id,name,ctx)=>{V.chat={id,name,ctx};A.chatPaint()},
 chatPaint:()=>{const m=ses(),c=V.chat;const L=S.msgs.filter(x=>(x.a===m.id&&x.b===c.id)||(x.b===m.id&&x.a===c.id));sheet(`<div class="row" style="justify-content:space-between"><h3 style="margin:0">💬 ${esc(c.name)}</h3><button class="btn s g" onclick="closeSheet()">✕</button></div><div style="min-height:120px;max-height:45vh;overflow:auto;margin:8px 0">${L.map(x=>`<div class="msg ${x.a===m.id?"me":"ot"}">${esc(x.text)}</div>`).join("")||`<div class="mut">${esc(c.ctx||"")} के बारे में बात शुरू करें</div>`}</div><div class="row"><input id="cm1" style="flex:1" placeholder="संदेश लिखें" onkeydown="if(event.key==='Enter')A.chatSend()"><button class="btn" onclick="A.chatSend()">➤</button></div>`)},
 chatSend:safe(()=>{const t=val("cm1");if(!t)return;const m=ses();tx(()=>{S.msgs.push({id:uid("m"),a:m.id,b:V.chat.id,text:t,ts:now()});return{ev:{t:"msg",to:V.chat.id}}});A.chatPaint()}),
 /* sahayak */
 sahayak:()=>{sheet(shHtml());const e=$("#shlog");e&&(e.scrollTop=e.scrollHeight)},
 shSend:safe(()=>{const t=val("shin");if(!t)return;SH.log.push({r:"u",t});const a=sahayakAnswer(t);SH.log.push({r:"b",t:a.t,act:a.act});A.sahayak();speak(a.t)}),
 mic:()=>{const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return toast("इस ब्राउज़र में वॉइस इनपुट नहीं है — कृपया टाइप करें (Chrome Android में चलेगा)");try{const r=new R();r.lang=V.lang;r.interimResults=false;r.onresult=e=>{$("#shin").value=e.results[0][0].transcript;A.shSend()};r.onerror=()=>toast("आवाज़ नहीं सुनाई दी — टाइप कर सकते हैं");toast("बोलिए… 🎤");r.start()}catch(e){toast("माइक की अनुमति दें")}}
};
window.A=A;window.V=V;window.paintItems=paintItems;window.closeSheet=closeSheet;window.render=render;window.$=$;

/* ---------- realtime sync across tabs/devices ---------- */
if(bc)bc.onmessage=e=>{
  S=load()||S;const d=e.data||{},s=ses(),m=me();
  if(s&&s.role==="seller"&&m&&d.t==="booking"&&S.orders.some(o=>eligible(m,o)&&now()-o.created<5000)){if(m.sound!==false)beep();toast("🔔 नई बुकिंग आई है!")}
  if(s&&d.t==="msg"&&d.to===s.id){beep();toast("💬 नया संदेश")}
  const a=document.activeElement;if($("#sheet").classList.contains("on")||(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)))return;render()};

/* ---------- boot ---------- */
render();
setTimeout(()=>$("#splash").classList.add("out"),1900);setTimeout(()=>$("#splash").remove(),2600);
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
