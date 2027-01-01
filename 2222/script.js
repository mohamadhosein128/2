const DB_NAME="MHPUniversePro",DB_VERSION=1;
let db=null,items=JSON.parse(localStorage.getItem("mhp_universe_items")||"[]"),role=null,editingId=null,editingType=null,selectedSeries=null,activeSeason=1,videoUrl=null,isSaving=false;
const $=id=>document.getElementById(id);
const fa=n=>Number(n||0).toLocaleString("fa-IR");
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const persist=()=>localStorage.setItem("mhp_universe_items",JSON.stringify(items));
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("assets"))r.result.createObjectStore("assets",{keyPath:"id"});};r.onsuccess=()=>{db=r.result;resolve();};r.onerror=()=>reject(r.error);});}
function putAsset(file){return new Promise((resolve,reject)=>{if(!file)return resolve(null);const id=uid(),tx=db.transaction("assets","readwrite");tx.objectStore("assets").put({id,blob:file,name:file.name,type:file.type});tx.oncomplete=()=>resolve(id);tx.onerror=()=>reject(tx.error);});}
function getAsset(id){return new Promise(resolve=>{if(!id)return resolve(null);const r=db.transaction("assets","readonly").objectStore("assets").get(id);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>resolve(null);});}
function removeAsset(id){return new Promise(resolve=>{if(!id)return resolve();const tx=db.transaction("assets","readwrite");tx.objectStore("assets").delete(id);tx.oncomplete=resolve;tx.onerror=resolve;});}
function show(id){$(id).classList.add("open");}function hide(id){$(id).classList.remove("open");}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>hide(b.dataset.close)));
document.querySelectorAll(".overlay").forEach(o=>o.addEventListener("click",e=>{if(e.target===o&&o.id!=="adminOverlay")hide(o.id);}));
$("openAdmin").onclick=()=>{ $("adminPassword").value="";$("loginError").textContent="";show("loginOverlay");};
$("loginBtn").onclick=login;
$("adminPassword").addEventListener("keydown",e=>{if(e.key==="Enter")login();});
function login(){const p=$("adminPassword").value;if(p==="netuu")role="super";else if(p==="mhppr")role="editor";else{$("loginError").textContent="رمز عبور اشتباه است.";return;}hide("loginOverlay");$("adminRoleLabel").textContent=role==="super"?"مدیر کل":"ویرایشگر";openAdminView("overview");refreshAdmin();show("adminOverlay");}
$("closeAdmin").onclick=()=>hide("adminOverlay");$("logoutBtn").onclick=()=>{role=null;hide("adminOverlay");};
document.querySelectorAll(".side-link").forEach(b=>b.onclick=()=>openAdminView(b.dataset.adminView));
document.querySelectorAll("[data-jump]").forEach(b=>b.onclick=()=>{openAdminView("add");setType(b.dataset.type);});
function openAdminView(view){document.querySelectorAll(".admin-view").forEach(v=>v.classList.add("hidden"));$(view+"View").classList.remove("hidden");document.querySelectorAll(".side-link").forEach(b=>b.classList.toggle("selected",b.dataset.adminView===view));$("adminPageTitle").textContent=({overview:"نمای کلی",add:"افزودن محتوا",library:"کتابخانه محتوا"})[view];if(view==="library")renderLibrary();}
document.querySelectorAll("#typeSwitch button").forEach(b=>b.onclick=()=>setType(b.dataset.type));
function setType(type){document.querySelectorAll("#typeSwitch button").forEach(b=>b.classList.toggle("chosen",b.dataset.type===type));const ep=type==="episode",series=type==="series";$("parentSeriesField").classList.toggle("hidden",!ep);$("episodeFields").classList.toggle("hidden",!ep);$("episodeNameField").classList.toggle("hidden",!ep);$("metaFields").classList.toggle("hidden",ep);$("descriptionField").classList.toggle("hidden",ep);$("posterUpload").classList.toggle("hidden",ep);$("videoUpload").classList.toggle("hidden",series);$("titleField").classList.toggle("hidden",ep);$("editorHeading").textContent=editingId?"ویرایش محتوا":({movie:"افزودن فیلم",series:"ساخت سریال جدید",episode:"افزودن قسمت سریال"})[type];refreshSeriesSelect();}
function refreshSeriesSelect(){const s=$("parentSeries");s.innerHTML="";items.filter(x=>x.type==="series").forEach(x=>{const o=document.createElement("option");o.value=x.id;o.textContent=x.title;s.appendChild(o);});}
$("posterFile").onchange=e=>$("posterFileName").textContent=e.target.files[0]?.name||"هنوز فایلی انتخاب نشده";
$("videoFile").onchange=e=>$("videoFileName").textContent=e.target.files[0]?.name||"هنوز فایلی انتخاب نشده";
$("saveContent").onclick=saveItem;$("cancelEdit").onclick=resetEditor;
async function saveItem(){
  if(isSaving) return;
  isSaving=true;
  const saveButton=$("saveContent");
  saveButton.disabled=true;
  try{
    const selectedType=document.querySelector("#typeSwitch .chosen");
    if(!selectedType) throw new Error("نوع محتوا انتخاب نشده است.");
    const type=selectedType.dataset.type;
    const old=editingId?items.find(x=>x.id===editingId):null;
    const title=$("itemTitle").value.trim();
    const video=$("videoFile").files[0];
    const poster=$("posterFile").files[0];

    if(type!=="episode"&&!title){
      alert("نام محتوا را وارد کن.");
      return;
    }
    if(!old&&type!=="episode"){
      const year=$("itemYear").value.trim();
      const duplicate=items.some(x=>x.type===type&&(x.title||"").trim().toLowerCase()===title.toLowerCase()&&(x.year||"")===year);
      if(duplicate){
        alert("این عنوان با همین سال قبلاً ثبت شده است؛ از کتابخانه محتوا آن را بررسی کن.");
        return;
      }
    }
    if(type==="episode"&&!$("parentSeries").value){
      alert("ابتدا یک سریال بساز.");
      return;
    }
    if((type==="movie"||type==="episode")&&!old&&!video){
      alert("فایل ویدیو را انتخاب کن.");
      return;
    }

    const obj=old||{id:uid(),type};
    if(!old) items.push(obj);
    obj.type=type;

    if(type==="episode"){
      obj.seriesId=$("parentSeries").value;
      obj.season=Math.max(1,Number($("seasonNo").value)||1);
      obj.episode=Math.max(1,Number($("episodeNo").value)||1);
      obj.title=$("episodeName").value.trim();
      if(video){
        await removeAsset(obj.videoAsset);
        obj.videoAsset=await putAsset(video);
      }
    }else{
      obj.title=title;
      obj.year=$("itemYear").value;
      obj.genre=$("itemGenre").value.trim();
      obj.description=$("itemDescription").value.trim();
      if(poster){
        await removeAsset(obj.posterAsset);
        obj.posterAsset=await putAsset(poster);
      }
      if(type==="movie"&&video){
        await removeAsset(obj.videoAsset);
        obj.videoAsset=await putAsset(video);
      }
    }

    persist();
    resetEditor();
    refreshAdmin();
    renderPublic();
    $("saveMessage").textContent="محتوا با موفقیت ذخیره شد.";
    setTimeout(()=>$("saveMessage").textContent="",3500);
  }catch(e){
    console.error(e);
    alert("ذخیره انجام نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کن.");
  }finally{
    isSaving=false;
    saveButton.disabled=false;
  }
}
function resetEditor(){editingId=null;editingType=null;$("itemTitle").value="";$("itemYear").value="";$("itemGenre").value="";$("itemDescription").value="";$("episodeName").value="";$("seasonNo").value=1;$("episodeNo").value=1;$("posterFile").value="";$("videoFile").value="";$("posterFileName").textContent="هنوز فایلی انتخاب نشده";$("videoFileName").textContent="هنوز فایلی انتخاب نشده";$("cancelEdit").classList.add("hidden");$("saveContent").textContent="ذخیره محتوا ←";setType("movie");}
async function assetUrl(id){const a=await getAsset(id);return a?URL.createObjectURL(a.blob):"";}
function placeholder(title){return "https://placehold.co/600x850/17191d/d8b46a?text="+encodeURIComponent(title||"MHP+UNIVERSE");}
async function renderPublic(){const movies=items.filter(x=>x.type==="movie"),series=items.filter(x=>x.type==="series");$("movieGrid").innerHTML="";$("seriesGrid").innerHTML="";for(const x of movies){const u=await assetUrl(x.posterAsset);$("movieGrid").append(makePoster(x,u,`فیلم · ${x.year||"—"} · ${x.genre||"سینمایی"}`,()=>playItem(x)));}for(const x of series){const u=await assetUrl(x.posterAsset),count=items.filter(e=>e.type==="episode"&&e.seriesId===x.id).length;$("seriesGrid").append(makePoster(x,u,`سریال · ${fa(count)} قسمت · ${x.year||"—"}`,()=>openSeries(x.id)));} $("movieEmpty").classList.toggle("hidden",movies.length>0);$("seriesEmpty").classList.toggle("hidden",series.length>0);$("movieCount").textContent=fa(movies.length)+" عنوان";$("seriesCount").textContent=fa(series.length)+" عنوان";$("heroMovieCount").textContent=fa(movies.length);$("heroSeriesCount").textContent=fa(series.length);applySearch();}
function makePoster(item,url,meta,click){const card=document.createElement("article");card.className="poster-card";const imgWrap=document.createElement("div");imgWrap.className="poster-image";const img=document.createElement("img");img.src=url||placeholder(item.title);img.alt=item.title;const shade=document.createElement("div");shade.className="poster-shade";const type=document.createElement("span");type.className="poster-type";type.textContent=item.type==="movie"?"FILM":"SERIES";const play=document.createElement("span");play.className="poster-play";play.textContent="▶";imgWrap.append(img,shade,type,play);const info=document.createElement("div");info.className="poster-info";const h=document.createElement("h3");h.textContent=item.title;const p=document.createElement("p");p.textContent=meta;info.append(h,p);card.append(imgWrap,info);card.onclick=click;return card;}
async function playItem(item){if(!item.videoAsset)return alert("برای این فیلم فایل ویدیو ثبت نشده.");await playVideo(item.videoAsset,item.title);}
async function openSeries(id){selectedSeries=id;const s=items.find(x=>x.id===id&&x.type==="series");if(!s)return;const u=await assetUrl(s.posterAsset);$("seriesHero").innerHTML="";const hero=document.createElement("div");hero.className="series-hero";const img=document.createElement("img");img.src=u||placeholder(s.title);const info=document.createElement("div");const tag=document.createElement("span");tag.className="section-overline";tag.textContent="MHP SERIES COLLECTION";const h=document.createElement("h2");h.textContent=s.title;const meta=document.createElement("div");meta.className="series-meta";meta.textContent=[s.year,s.genre].filter(Boolean).join(" · ");const p=document.createElement("p");p.textContent=s.description||"توضیحی برای این سریال ثبت نشده است.";info.append(tag,h,meta,p);hero.append(img,info);$("seriesHero").append(hero);const seasons=[...new Set(items.filter(e=>e.type==="episode"&&e.seriesId===id).map(e=>e.season))].sort((a,b)=>a-b);$("seasonTabs").innerHTML="";if(!seasons.length){$("seasonTabs").textContent="هنوز فصلی ثبت نشده";$("episodeGrid").innerHTML='<div class="empty-state">قسمتی برای نمایش وجود ندارد.</div>';$("episodeTotal").textContent="۰ قسمت";}else{seasons.forEach((n,i)=>{const b=document.createElement("button");b.className="season-tab"+(i===0?" active":"");b.textContent="فصل "+fa(n);b.onclick=()=>renderEpisodes(n,b);$("seasonTabs").append(b);});renderEpisodes(seasons[0],$("seasonTabs").firstChild);}show("seriesOverlay");}
function renderEpisodes(season,button){activeSeason=season;document.querySelectorAll(".season-tab").forEach(b=>b.classList.remove("active"));button.classList.add("active");const eps=items.filter(e=>e.type==="episode"&&e.seriesId===selectedSeries&&e.season===season).sort((a,b)=>a.episode-b.episode);$("episodeGrid").innerHTML="";$("episodeTotal").textContent=fa(eps.length)+" قسمت";eps.forEach(e=>{const b=document.createElement("button");b.className="episode-tile";const n=document.createElement("span");n.className="episode-number";n.textContent=fa(e.episode);const d=document.createElement("span");const strong=document.createElement("strong");strong.textContent=e.title||"قسمت "+fa(e.episode);const small=document.createElement("small");small.textContent="فصل "+fa(e.season)+" · قسمت "+fa(e.episode);d.append(strong,small);b.append(n,d);b.onclick=()=>{hide("seriesOverlay");playEpisode(e);};$("episodeGrid").append(b);});}
async function playEpisode(e){if(!e.videoAsset)return alert("ویدیوی این قسمت ثبت نشده.");const s=items.find(x=>x.id===e.seriesId);await playVideo(e.videoAsset,`${s?.title||"سریال"} · فصل ${e.season} قسمت ${e.episode}`);}
async function playVideo(assetId,title){const a=await getAsset(assetId);if(!a)return alert("فایل ویدیو پیدا نشد.");if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=URL.createObjectURL(a.blob);$("videoPlayer").src=videoUrl;$("playerTitle").textContent=title;$("downloadLink").href=videoUrl;$("downloadLink").download=a.name||"MHP-video";show("playerOverlay");$("videoPlayer").play().catch(()=>{});}
$("playerOverlay").querySelector(".close-btn").onclick=()=>{const v=$("videoPlayer");v.pause();v.removeAttribute("src");v.load();if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=null;hide("playerOverlay");};
function refreshAdmin(){const films=items.filter(x=>x.type==="movie").length,series=items.filter(x=>x.type==="series").length,eps=items.filter(x=>x.type==="episode").length;$("statMovies").textContent=fa(films);$("statSeries").textContent=fa(series);$("statEpisodes").textContent=fa(eps);refreshSeriesSelect();renderLibrary();}
async function renderLibrary(){const q=($("librarySearch").value||"").trim().toLowerCase();$("libraryList").innerHTML="";const list=items.filter(x=>{const parent=x.type==="episode"?items.find(s=>s.id===x.seriesId):null;return (x.title||"").toLowerCase().includes(q)||(parent?.title||"").toLowerCase().includes(q);});if(!list.length){$("libraryList").innerHTML='<div class="empty-state">محتوایی پیدا نشد.</div>';return;}for(const x of list){const row=document.createElement("div");row.className="library-row";const img=document.createElement("img");img.className="library-thumb";img.src=x.type==="episode"?placeholder("EP"):((await assetUrl(x.posterAsset))||placeholder(x.title));const info=document.createElement("div");info.className="library-row-info";const strong=document.createElement("strong");const small=document.createElement("small");if(x.type==="episode"){const parent=items.find(s=>s.id===x.seriesId);strong.textContent=x.title||`قسمت ${x.episode}`;small.textContent=`قسمت سریال: ${parent?.title||"نامشخص"} · فصل ${x.season} · قسمت ${x.episode}`;}else{strong.textContent=x.title;small.textContent=x.type==="movie"?"فیلم":"سریال";}info.append(strong,small);row.append(img,info);{const actions=document.createElement("div");actions.className="library-row-actions";if(role==="super"){const edit=document.createElement("button");edit.className="mini-btn";edit.textContent="ویرایش";edit.onclick=()=>editItem(x.id);actions.append(edit);}const del=document.createElement("button");del.className="mini-btn delete";del.textContent="حذف";del.onclick=()=>deleteItem(x.id);actions.append(del);row.append(actions);} $("libraryList").append(row);}}
$("librarySearch").oninput=renderLibrary;
function editItem(id){if(role!=="super")return;const x=items.find(a=>a.id===id);if(!x)return;editingId=id;openAdminView("add");setType(x.type);if(x.type==="episode"){$("parentSeries").value=x.seriesId;$("seasonNo").value=x.season;$("episodeNo").value=x.episode;$("episodeName").value=x.title||"";}else{$("itemTitle").value=x.title||"";$("itemYear").value=x.year||"";$("itemGenre").value=x.genre||"";$("itemDescription").value=x.description||"";} $("editorHeading").textContent="ویرایش محتوا";$("saveContent").textContent="ثبت تغییرات ←";$("cancelEdit").classList.remove("hidden");$("saveMessage").textContent="برای جایگزینی فایل، فایل جدید انتخاب کن؛ در غیر این صورت فایل فعلی حفظ می‌شود.";}
async function deleteItem(id){if(!role)return;const x=items.find(a=>a.id===id);if(!x||!confirm("این محتوا حذف شود؟"))return;if(x.type==="series"){const children=items.filter(e=>e.type==="episode"&&e.seriesId===id);for(const e of children)await removeAsset(e.videoAsset);items=items.filter(e=>e.seriesId!==id);await removeAsset(x.posterAsset);}else{await removeAsset(x.posterAsset);await removeAsset(x.videoAsset);}items=items.filter(a=>a.id!==id);persist();refreshAdmin();renderPublic();}
$("searchToggle").onclick=()=>{$("searchRow").classList.toggle("hidden");if(!$("searchRow").classList.contains("hidden"))$("searchInput").focus();};
$("searchInput").oninput=applySearch;$("clearSearch").onclick=()=>{$("searchInput").value="";applySearch();};
function applySearch(){const q=($("searchInput")?.value||"").trim().toLowerCase();document.querySelectorAll(".poster-card").forEach(c=>c.classList.toggle("hidden",!c.textContent.toLowerCase().includes(q)));}
async function init(){try{await openDB();renderPublic();}catch(e){console.error(e);alert("ذخیره‌سازی مرورگر فعال نیست. لطفاً با Chrome یا Edge و از طریق Live Server اجرا کن.");}}
init();