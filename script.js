/* NOVA OS — browser-only desktop prototype
   All user data stays in this browser unless exported by the user. */
(() => {
  "use strict";
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const STORAGE_KEY = "nova-os-data-v1";
  const BUILD_VERSION = "2026-12-01.1";
  const VERSION_FILE = "version.json";
  const apps = [
    ["files","Files","▤"],["editor","Text Editor","✎"],["calculator","Calculator","＋"],["gallery","Gallery","▧"],
    ["media","Media Player","♫"],["browser","Nova Browser","◎"],["clock","Clock","◷"],["tasks","Task Manager","▥"],
    ["calendar","Calendar","▦"],["notes","Notes","▤"],["mail","Mail","✉"],["settings","Settings","⚙"],
    ["games","Game Center","♡"],["store","App Store","✧"],["pdf","PDF Viewer","▧"],["weather","Weather","☼"],
    ["notifications","Notifications","♧"],["control","Control Center","☼"],["recycle","Recycle Bin","♲"],["focus","Focus Mode","◌"]
  ];
  const defaultState = {
    profile:{name:"Nova User",avatar:"N"},
    theme:"light",accent:"#c5ad94",sound:true,focus:false,
    wallpaper:"",notes:"",editorText:"",events:[],customGames:[],files:[],recycle:[],
    workspaces:["Personal","School","Creative","Gaming"],activeWorkspace:"Personal",
    notifications:[],wallpaperChoice:"default",mailAddress:"",mailSubject:"",
    customAccent:"#c5ad94",dockHidden:false,installedGames:[]
  };
  let state = loadState(), zIndex=10, windowCount=0, bootDone=false, audioCtx=null;
  const openWindows = new Map();

  function loadState(){
    try{return {...defaultState,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")};}
    catch{return {...defaultState};}
  }
  function saveState(){
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
    catch(e){notify("Storage is full","Export a backup or remove some stored data.");}
  }
  function notify(title,message){
    state.notifications.unshift({title,message,time:new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})});
    state.notifications=state.notifications.slice(0,30); saveState(); renderNotifications();
  }
  function sound(){
    if(!state.sound) return;
    try{
      audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();
      const o=audioCtx.createOscillator(),g=audioCtx.createGain();
      o.type="sine";o.frequency.value=660;g.gain.setValueAtTime(.045,audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.12);
      o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.13);
    }catch{}
  }
  function icon(id){return (apps.find(a=>a[0]===id)||[])[2]||"✦";}
  function title(id){return (apps.find(a=>a[0]===id)||[])[1]||id;}
  function safeText(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function applyState(){
    document.body.classList.toggle("dark",state.theme==="dark");
    document.body.classList.toggle("focus-mode",!!state.focus);
    document.documentElement.style.setProperty("--accent",state.accent||state.customAccent);
    if(state.wallpaper) $(".desktop").style.backgroundImage=`linear-gradient(rgba(245,239,229,.12),rgba(245,239,229,.12)),url("${state.wallpaper}")`;
    $("#welcomeName").textContent=`Hello, ${state.profile.name||"there"}.`;
    $("#lockName").textContent=state.profile.name;$("#lockAvatar").textContent=state.profile.avatar||"N";
    $("#accentPicker").value=state.accent||"#c5ad94";$("#soundToggle").checked=state.sound;
    $("#focusToggle").textContent=state.focus?"Turn off":"Turn on";
    renderDesktopIcons();renderDock();renderWorkspaces();renderNotifications();
  }
  function renderDesktopIcons(){
    const ids=["files","editor","calculator","gallery","notes","settings","games","browser"];
    $("#desktopIcons").innerHTML=ids.map(id=>`<button class="desktop-app" data-app="${id}"><span class="app-glyph">${icon(id)}</span><span>${title(id)}</span></button>`).join("");
  }
  function renderDock(){
    const ids=["files","editor","calculator","gallery","media","notes","browser","settings"];
    $("#dockApps").innerHTML=ids.map(id=>`<button data-app="${id}" title="${title(id)}"><span>${icon(id)}</span><small>${title(id)}</small></button>`).join("");
  }
  function renderLauncher(filter=""){
    $("#launcherApps").innerHTML=apps.filter(a=>a[1].toLowerCase().includes(filter.toLowerCase())).map(a=>`<button class="app-tile" data-app="${a[0]}"><span class="app-glyph">${a[2]}</span><small>${a[1]}</small></button>`).join("");
  }
  function renderNotifications(){
    const list=$("#notificationList");
    list.innerHTML=state.notifications.length?state.notifications.map(n=>`<div class="notification-item"><strong>${safeText(n.title)}</strong><div>${safeText(n.message)}</div><small>${safeText(n.time)}</small></div>`).join(""):'<p class="muted">You’re all caught up.</p>';
  }
  function renderWorkspaces(){
    $("#workspaceName").textContent=state.activeWorkspace;
    $("#workspaceList").innerHTML=state.workspaces.map(w=>`<button class="workspace-item ${w===state.activeWorkspace?"selected":""}" data-workspace="${safeText(w)}">${w===state.activeWorkspace?"●":"○"} ${safeText(w)}</button>`).join("");
  }
  function updateClock(){
    const d=new Date(),time=d.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
    $("#topClock").textContent=time;$("#widgetClock").textContent=time;$("#lockClock").textContent=time;
    const date=d.toLocaleDateString([], {weekday:"long",month:"long",day:"numeric"});
    $("#topDate").textContent=d.toLocaleDateString([], {month:"short",day:"numeric"});$("#widgetDate").textContent=date;$("#lockDate").textContent=date;
    $("#calendarMini").innerHTML=["S","M","T","W","T","F","S"].map(x=>`<span class="cal-head">${x}</span>`).join("")+
      Array.from({length:new Date(d.getFullYear(),d.getMonth(),1).getDay()},()=>"<span></span>").join("")+
      Array.from({length:new Date(d.getFullYear(),d.getMonth()+1,0).getDate()},(_,i)=>`<span class="cal-day ${i+1===d.getDate()?"today":""}">${i+1}</span>`).join("");
  }
  function show(el){el.classList.remove("hidden");}
  function hide(el){el.classList.add("hidden");}
  function openApp(id){
    if(id==="control"){show($("#controlPanel"));return;}
    if(id==="notifications"){show($("#notificationPanel"));return;}
    if(id==="focus"){toggleFocus();return;}
    if(openWindows.has(id)){const win=openWindows.get(id);win.classList.remove("minimized");win.style.display="flex";focusWindow(win);return;}
    const win=document.createElement("section");
    win.className="app-window";win.dataset.id=id;
    const offset=(windowCount++%7)*27;
    win.style.left=`${Math.max(12,Math.min(130,90+offset))}px`;win.style.top=`${Math.max(12,Math.min(100,65+offset))}px`;
    win.style.zIndex=++zIndex;
    win.innerHTML=`<div class="window-titlebar"><div class="window-title"><span>${icon(id)}</span>${title(id)}</div><div class="window-controls"><button data-minimize title="Minimize">−</button><button data-maximize title="Maximize">□</button><button data-close-window title="Close">×</button></div></div><div class="window-body">${appContent(id)}</div><div class="resize-handle"></div>`;
    $("#windowLayer").appendChild(win);openWindows.set(id,win);focusWindow(win);wireWindow(win);sound();
    if(id==="notes") $("#notesArea",win).value=state.notes||"";
    if(id==="editor") $("#editorArea",win).value=state.editorText||"";
    if(id==="files") renderFiles(win);
    if(id==="calendar") renderEvents(win);
    if(id==="games") renderGames(win);
    if(id==="recycle") renderRecycle(win);
    if(id==="tasks") renderTasks(win);
    if(id==="clock") startClockApp(win);
    if(id==="weather") renderWeather(win);
    notify(`${title(id)} opened`,"Your application is ready.");
  }
  function focusWindow(win){$$(".app-window").forEach(w=>w.classList.remove("active"));win.classList.add("active");win.style.zIndex=++zIndex;}
  function wireWindow(win){
    const bar=$(".window-titlebar",win);
    bar.addEventListener("pointerdown",e=>{
      if(e.target.closest("button")||win.classList.contains("maximized"))return;
      focusWindow(win);const r=win.getBoundingClientRect(),sx=e.clientX,sy=e.clientY,ox=r.left,oy=r.top;
      bar.setPointerCapture(e.pointerId);
      const move=ev=>{win.style.left=Math.max(0,ox+ev.clientX-sx)+"px";win.style.top=Math.max(0,oy+ev.clientY-sy)+"px";};
      const up=()=>{bar.removeEventListener("pointermove",move);bar.removeEventListener("pointerup",up);};
      bar.addEventListener("pointermove",move);bar.addEventListener("pointerup",up);
    });
    win.addEventListener("pointerdown",()=>focusWindow(win));
    $("[data-close-window]",win).onclick=()=>{openWindows.delete(win.dataset.id);win.remove();};
    $("[data-minimize]",win).onclick=()=>{win.style.display="none";win.classList.add("minimized");};
    $("[data-maximize]",win).onclick=()=>{win.classList.toggle("maximized");};
    const handle=$(".resize-handle",win);
    handle.addEventListener("pointerdown",e=>{
      e.preventDefault();const r=win.getBoundingClientRect(),sx=e.clientX,sy=e.clientY,sw=r.width,sh=r.height;
      const move=ev=>{win.style.width=Math.max(300,sw+ev.clientX-sx)+"px";win.style.height=Math.max(210,sh+ev.clientY-sy)+"px";};
      const up=()=>{window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);};
      window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);
    });
  }
  function appContent(id){
    switch(id){
      case "files":return `<h2>My Files</h2><p class="muted">Import files with your permission or create folders inside Nova.</p><button class="action-button" id="importFiles">＋ Import files</button><button class="soft-button" id="newVirtualFile">＋ New text file</button><div id="fileList"></div>`;
      case "editor":return `<h2>Text Editor</h2><input class="field" id="editorTitle" value="Untitled document" aria-label="Document title"><textarea class="field" id="editorArea" placeholder="Start writing something lovely..."></textarea><button class="action-button" id="saveEditor">Save document</button>`;
      case "calculator":return `<h2>Calculator</h2><input class="field" id="calcDisplay" value="0" readonly style="text-align:right;font-size:25px"><div class="calc-grid">${["7","8","9","÷","4","5","6","×","1","2","3","−","0",".","C","+","(",")","⌫","="].map(x=>`<button class="soft-button calc-key" data-key="${x}">${x}</button>`).join("")}</div>`;
      case "gallery":return `<h2>Gallery</h2><p class="muted">Choose images from your device to preview them here.</p><button class="action-button" id="galleryImport">Import images</button><div id="galleryGrid" class="gallery-grid"></div>`;
      case "media":return `<h2>Media Player</h2><p class="muted">Choose an audio or video file from your device.</p><input type="file" id="mediaFile" class="field" accept="audio/*,video/*"><div id="mediaArea"></div>`;
      case "browser":return `<h2>Nova Browser</h2><p class="muted">Some websites prevent being displayed inside another website. If a page does not load, open it in a new tab.</p><form id="browserForm" class="browser-bar"><input class="field" id="browserUrl" value="https://example.com"><button class="action-button">Go</button><button type="button" class="soft-button" id="openTab">New tab</button></form><iframe class="browser-frame" id="browserFrame" title="Website preview" sandbox="allow-forms allow-scripts allow-same-origin allow-popups"></iframe>`;
      case "clock":return `<h2>Clock</h2><div class="content-card"><div class="eyebrow">LOCAL TIME</div><div id="clockLarge" style="font-size:45px">--:--</div><div id="clockLongDate"></div></div><h3>Timer</h3><input class="field" id="timerMinutes" type="number" min="1" max="240" value="5"><button class="action-button" id="startTimer">Start timer</button><div id="timerStatus" class="muted">Ready when you are.</div>`;
      case "tasks":return `<h2>Task Manager</h2><p class="muted">Applications currently open in Nova OS.</p><div id="taskList"></div>`;
      case "calendar":return `<h2>Calendar</h2><div id="eventList"></div><h3>Add an event</h3><input class="field" id="eventName" placeholder="Event name"><input class="field" id="eventDate" type="date"><button class="action-button" id="addEvent">Save event</button>`;
      case "notes":return `<h2>Notes</h2><p class="muted">Your notes save automatically in this browser.</p><textarea class="field" id="notesArea" placeholder="Write down an idea, reminder, or little thought..."></textarea><small class="muted" id="notesSaved">Saved locally</small>`;
      case "mail":return `<h2>Mail</h2><p class="muted">This is a local mail launcher, not an email server. Use your provider to send and receive messages.</p><input class="field" id="mailTo" placeholder="Recipient email address"><input class="field" id="mailSubject" placeholder="Subject"><textarea class="field" id="mailBody" placeholder="Write a message..."></textarea><button class="action-button" id="openMail">Open email app</button>`;
      case "settings":return settingsContent();
      case "games":return `<h2>Game Center</h2><p class="muted">Add browser games hosted on GitHub Pages.</p><input class="field" id="gameName" placeholder="Game name"><input class="field" id="gameUrl" placeholder="https://username.github.io/game/"><button class="action-button" id="addGame">Add game</button><div id="gameList"></div>`;
      case "store":return `<h2>Nova App Store</h2><p class="muted">Your built-in applications are available in the launcher. Add your own GitHub Pages games in Game Center.</p><div class="content-card"><strong>Nova collection</strong><p>Files, Notes, Calculator, Gallery, Media Player, Browser, Calendar and more.</p><button class="action-button" data-open-launcher>Browse applications</button></div>`;
      case "pdf":return `<h2>PDF Viewer</h2><p class="muted">Select a PDF from your device. It opens in a browser viewer.</p><input class="field" id="pdfFile" type="file" accept="application/pdf"><div id="pdfArea"></div>`;
      case "weather":return `<h2>Weather</h2><p class="muted">Weather information is not fetched automatically in this offline-friendly build. You can open a weather website in Nova Browser.</p><button class="action-button" data-weather-link>Open weather website</button>`;
      case "notifications":return `<h2>Notification Center</h2><div id="notificationWindowList"></div>`;
      case "control":return `<h2>Control Center</h2><p>Use the top-right control center for quick appearance, focus and sound settings.</p><button class="action-button" data-app="settings">Open Settings</button>`;
      case "recycle":return `<h2>Recycle Bin</h2><p class="muted">Restore or permanently remove Nova-created virtual files.</p><div id="recycleList"></div>`;
      case "focus":return `<h2>Focus Mode</h2><p>Reduce desktop distractions while you work.</p><button class="action-button" id="focusWindowToggle">Toggle Focus Mode</button>`;
      default:return `<h2>${title(id)}</h2><p>This Nova application is ready for future expansion.</p>`;
    }
  }
  function settingsContent(){
    return `<h2>Settings</h2><div class="settings-tabs"><button class="soft-button" data-settings-tab="appearance">Appearance</button><button class="soft-button" data-settings-tab="profile">Profile</button><button class="soft-button" data-settings-tab="storage">Storage & backup</button><button class="soft-button" data-settings-tab="system">System</button></div><div id="settingsContent">${settingsSection("appearance")}</div>`;
  }
  function settingsSection(tab){
    if(tab==="appearance")return `<h3>Personalize Nova</h3><p class="muted">Choose a built-in look or upload your own wallpaper.</p><div class="swatch-row">${["#c5ad94","#d8c4b0","#b9b6c9","#b8c8c1","#d6aeb0","#e4c58d"].map(c=>`<button class="swatch" data-accent="${c}" style="background:${c}" title="${c}"></button>`).join("")}</div><button class="action-button" id="uploadWallpaper">Upload wallpaper</button><button class="soft-button" id="settingsDark">Toggle dark mode</button><button class="soft-button" id="settingsSound">Toggle sounds</button><p class="muted">Your wallpaper and theme preferences are stored locally.</p>`;
    if(tab==="profile")return `<h3>Your profile</h3><label>Display name<input class="field" id="profileName" value="${safeText(state.profile.name)}"></label><label>Avatar letter or symbol<input class="field" id="profileAvatar" maxlength="3" value="${safeText(state.profile.avatar)}"></label><button class="action-button" id="saveProfile">Save profile</button>`;
    if(tab==="storage")return `<h3>Backup your Nova data</h3><p class="muted">Export a backup file to keep a copy of your settings, notes, events and virtual files. Imported device files are not included.</p><button class="action-button" id="exportBackup">Export backup</button><button class="soft-button" id="importBackup">Import backup</button><p class="muted">Browser data may be removed by school-device resets or browser policies. Keep backups somewhere safe.</p>`;
    return `<h3>System information</h3><p>Nova OS · Browser edition</p><p>Build: 2026-12-01.1</p><p>Platform: ${safeText(navigator.platform||"Browser")}</p><p class="muted">This desktop runs inside your browser and does not replace ChromeOS or Windows.</p><button class="soft-button" id="checkUpdate">Check version file</button><div id="updateStatus" class="muted"></div>`;
  }
  function renderFiles(win){
    const list=$("#fileList",win);
    list.innerHTML=state.files.map((f,i)=>`<div class="file-row"><span>📄 ${safeText(f.name)}</span><span><button class="soft-button" data-open-file="${i}">Open</button> <button class="soft-button" data-delete-file="${i}">Delete</button></span></div>`).join("")||'<p class="muted">No files yet. Import a file or create a text document.</p>';
  }
  function renderEvents(win){
    $("#eventList",win).innerHTML=state.events.length?state.events.sort((a,b)=>a.date.localeCompare(b.date)).map((e,i)=>`<div class="list-row"><span><strong>${safeText(e.name)}</strong><br><small>${safeText(e.date)}</small></span><button class="soft-button" data-delete-event="${i}">Delete</button></div>`).join(""):'<p class="muted">No events yet.</p>';
  }
  function renderGames(win){
    $("#gameList",win).innerHTML=state.customGames.map((g,i)=>`<div class="list-row"><span>🎮 ${safeText(g.name)}</span><span><button class="soft-button" data-play-game="${i}">Open</button><button class="soft-button" data-delete-game="${i}">×</button></span></div>`).join("")||'<p class="muted">Your game library is empty.</p>';
  }
  function renderRecycle(win){
    $("#recycleList",win).innerHTML=state.recycle.map((f,i)=>`<div class="file-row"><span>♲ ${safeText(f.name)}</span><span><button class="soft-button" data-restore="${i}">Restore</button><button class="soft-button" data-purge="${i}">Delete</button></span></div>`).join("")||'<p class="muted">The Recycle Bin is empty.</p>';
  }
  function renderTasks(win){
    $("#taskList",win).innerHTML=[...openWindows.keys()].map(id=>`<div class="list-row"><span>${icon(id)} ${title(id)}</span><button class="soft-button" data-task-close="${id}">Close app</button></div>`).join("")||'<p class="muted">No applications are running.</p>';
  }
  function startClockApp(win){
    const update=()=>{if(!win.isConnected)return;$("#clockLarge",win).textContent=new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"});$("#clockLongDate",win).textContent=new Date().toDateString();};
    update();win._clockInterval=setInterval(update,1000);
    const oldClose=$("[data-close-window]",win).onclick;
    $("[data-close-window]",win).onclick=()=>{clearInterval(win._clockInterval);oldClose();};
  }
  function renderWeather(win){}
  function toggleFocus(){state.focus=!state.focus;saveState();applyState();notify("Focus mode",state.focus?"Focus mode is on.":"Focus mode is off.");}
  function download(name,content,type="application/json"){
    const a=document.createElement("a"),url=URL.createObjectURL(new Blob([content],{type}));
    a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function addImportedFile(file){
    const entry={name:file.name,type:file.type,size:file.size,lastModified:file.lastModified,content:null};
    if(file.type.startsWith("text/")||/\.(txt|md|csv|json|html|css|js)$/i.test(file.name)){
      const reader=new FileReader();reader.onload=()=>{entry.content=reader.result;state.files.push(entry);saveState();refreshFileWindows();notify("File imported",file.name);};reader.readAsText(file);
    }else{
      state.files.push(entry);saveState();refreshFileWindows();notify("File added",`${file.name} is listed in My Files. Re-select it to preview its contents.`);
    }
  }
  function refreshFileWindows(){const w=openWindows.get("files");if(w)renderFiles(w);}
  function openFileEntry(index){
    const f=state.files[index];if(!f)return;
    if(f.content!==null){state.editorText=f.content;saveState();openApp("editor");const w=openWindows.get("editor");$("#editorTitle",w).value=f.name;$("#editorArea",w).value=f.content;}
    else notify("File reference",`${f.name} is listed, but the browser does not retain access to its original contents after the import picker closes. Re-import it to open it.`);
  }
  function assistantReply(q){
    const s=q.toLowerCase();
    if(s.includes("note")){openApp("notes");return "I opened Notes for you. Your writing saves automatically in this browser.";}
    if(s.includes("file")){openApp("files");return "I opened File Explorer. You can import files with the file picker.";}
    if(s.includes("setting")||s.includes("theme")||s.includes("wallpaper")){openApp("settings");return "Settings is open. You can personalize your wallpaper, colors and profile there.";}
    if(s.includes("calculator")){openApp("calculator");return "Your calculator is ready.";}
    if(s.includes("game")){openApp("games");return "Game Center is open. Add a GitHub Pages game link to your library.";}
    if(s.includes("app")||s.includes("search")){show($("#launcher"));renderLauncher();return "Here is your application collection.";}
    return "I can open Notes, Files, Settings, Calculator and Game Center, or show your applications. I'm a local assistant, so I don't connect to an online AI service.";
  }
  function handleClick(e){
    const appBtn=e.target.closest("[data-app]");if(appBtn){openApp(appBtn.dataset.app);hide($("#launcher"));return;}
    const close=e.target.closest("[data-close]");if(close){hide($("#"+close.dataset.close));return;}
    const assistantBtn=e.target.closest("[data-assistant]");if(assistantBtn){$(".assistant-message",$("#assistantPanel")).textContent=assistantReply(assistantBtn.dataset.assistant);return;}
    const tab=e.target.closest("[data-settings-tab]");if(tab){$("#settingsContent",tab.closest(".window-body")).innerHTML=settingsSection(tab.dataset.settingsTab);return;}
    const key=e.target.closest("[data-key]");if(key){calculatorKey(key.dataset.key);return;}
    const openFile=e.target.closest("[data-open-file]");if(openFile){openFileEntry(+openFile.dataset.openFile);return;}
    const delFile=e.target.closest("[data-delete-file]");if(delFile){const f=state.files.splice(+delFile.dataset.deleteFile,1)[0];state.recycle.push(f);saveState();refreshFileWindows();return;}
    const delEvent=e.target.closest("[data-delete-event]");if(delEvent){state.events.splice(+delEvent.dataset.deleteEvent,1);saveState();renderEvents(openWindows.get("calendar"));return;}
    const restore=e.target.closest("[data-restore]");if(restore){state.files.push(state.recycle.splice(+restore.dataset.restore,1)[0]);saveState();renderRecycle(openWindows.get("recycle"));refreshFileWindows();return;}
    const purge=e.target.closest("[data-purge]");if(purge){state.recycle.splice(+purge.dataset.purge,1);saveState();renderRecycle(openWindows.get("recycle"));return;}
    const play=e.target.closest("[data-play-game]");if(play){window.open(state.customGames[+play.dataset.playGame].url,"_blank","noopener");return;}
    const dg=e.target.closest("[data-delete-game]");if(dg){state.customGames.splice(+dg.dataset.deleteGame,1);saveState();renderGames(openWindows.get("games"));return;}
    const task=e.target.closest("[data-task-close]");if(task){const w=openWindows.get(task.dataset.taskClose);if(w){w.remove();openWindows.delete(task.dataset.taskClose);}renderTasks(openWindows.get("tasks"));return;}
    const accent=e.target.closest("[data-accent]");if(accent){state.accent=accent.dataset.accent;saveState();applyState();return;}
    if(e.target.closest("[data-open-launcher]")){show($("#launcher"));renderLauncher();return;}
    if(e.target.closest("[data-weather-link]")){window.open("https://www.weather.gov/","_blank","noopener");return;}
  }
  let calcValue="0",calcFresh=true;
  function calculatorKey(k){
    const d=$("#calcDisplay");if(!d)return;
    if(k==="C"){calcValue="0";calcFresh=true;}
    else if(k==="⌫"){calcValue=calcValue.length>1?calcValue.slice(0,-1):"0";}
    else if(k==="="){try{const expression=calcValue.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-");if(!/^[0-9+\-*/(). ]+$/.test(expression))throw 0;const result=Function('"use strict";return ('+expression+')')();if(!Number.isFinite(result))throw 0;calcValue=String(Number(result.toFixed(8)));calcFresh=true;}catch{calcValue="Error";calcFresh=true;}}
    else{if(calcFresh&&/[0-9.]/.test(k))calcValue="";calcValue=(calcValue==="0"&&/[0-9]/.test(k))?k:calcValue+k;calcFresh=false;}
    d.value=calcValue;
  }
  function setupEvents(){
    document.addEventListener("click",handleClick);
    $("#launcherButton").onclick=()=>{renderLauncher();show($("#launcher"));$("#launcherSearch").value="";};
    $("#launcherSearch").oninput=e=>renderLauncher(e.target.value);
    $("#assistantOrb").onclick=()=>show($("#assistantPanel"));
    $("#assistantDock").onclick=()=>show($("#assistantPanel"));
    $("#assistantForm").onsubmit=e=>{e.preventDefault();const q=$("#assistantInput").value.trim();if(!q)return;$(".assistant-message",$("#assistantPanel")).textContent=assistantReply(q);$("#assistantInput").value="";};
    $("#controlButton").onclick=()=>show($("#controlPanel"));
    $("#notificationButton").onclick=()=>show($("#notificationPanel"));
    $("#brandButton").onclick=()=>{renderLauncher();show($("#launcher"));};
    $("#themeToggle").onclick=()=>{state.theme=state.theme==="dark"?"light":"dark";saveState();applyState();};
    $("#accentPicker").oninput=e=>{state.accent=e.target.value;saveState();applyState();};
    $("#soundToggle").onchange=e=>{state.sound=e.target.checked;saveState();};
    $("#focusToggle").onclick=toggleFocus;
    $("#clearNotifications").onclick=()=>{state.notifications=[];saveState();renderNotifications();};
    $("#workspaceButton").onclick=()=>show($("#workspaceMenu"));
    $("#workspaceList").addEventListener("click",e=>{const b=e.target.closest("[data-workspace]");if(!b)return;state.activeWorkspace=b.dataset.workspace;saveState();renderWorkspaces();hide($("#workspaceMenu"));});
    $("#addWorkspace").onclick=()=>{const name=prompt("Name your new workspace:");if(name&&name.trim()&&!state.workspaces.includes(name.trim())){state.workspaces.push(name.trim());state.activeWorkspace=name.trim();saveState();renderWorkspaces();}};
    $("#lockButton").onclick=()=>{hide($("#launcher"));show($("#lockScreen"));};
    $("#unlockButton").onclick=()=>hide($("#lockScreen"));
    $("#skipBoot").onclick=finishBoot;
    $("#fileInput").onchange=e=>[...e.target.files].forEach(addImportedFile);
    $("#wallpaperInput").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{state.wallpaper=r.result;saveState();applyState();notify("Wallpaper updated","Your new wallpaper has been applied.");};r.readAsDataURL(f);};
    $("#backupInput").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const data=JSON.parse(r.result);state={...defaultState,...data};saveState();applyState();notify("Backup imported","Your Nova settings have been restored.");}catch{notify("Import failed","That file does not look like a valid Nova backup.");}};r.readAsText(f);};
    $("#dock").addEventListener("pointerenter",()=>$("#dock").classList.remove("hidden-dock"));
    document.addEventListener("pointermove",e=>{if(e.clientY>window.innerHeight-28)$("#dock").classList.remove("hidden-dock");});
    $("#dock").addEventListener("pointerleave",()=>{if(window.innerWidth>760)setTimeout(()=>$("#dock").classList.add("hidden-dock"),1800);});
    document.addEventListener("click",e=>{
      const win=e.target.closest(".app-window");if(win)focusWindow(win);
      if(e.target.id==="importFiles")$("#fileInput").click();
      if(e.target.id==="newVirtualFile"){const name=prompt("Name your text file:","New note.txt");if(name){state.files.push({name,content:"",type:"text/plain",virtual:true});saveState();const w=openWindows.get("files");if(w)renderFiles(w);}}
      if(e.target.id==="saveEditor"){state.editorText=$("#editorArea",e.target.closest(".app-window")).value;saveState();notify("Document saved","Your text is saved in this browser.");}
      if(e.target.id==="uploadWallpaper")$("#wallpaperInput").click();
      if(e.target.id==="settingsDark"){state.theme=state.theme==="dark"?"light":"dark";saveState();applyState();}
      if(e.target.id==="settingsSound"){state.sound=!state.sound;saveState();applyState();}
      if(e.target.id==="exportBackup")download("nova-os-backup.json",JSON.stringify(state,null,2));
      if(e.target.id==="importBackup")$("#backupInput").click();
      if(e.target.id==="saveProfile"){state.profile.name=$("#profileName").value.trim()||"Nova User";state.profile.avatar=$("#profileAvatar").value.trim()||"N";saveState();applyState();notify("Profile updated","Your profile has been saved.");}
      if(e.target.id==="checkUpdate")$("#updateStatus").textContent="Current build: 2026-12-01.1. Connect a version.json file when publishing updates.";
      if(e.target.id==="addGame"){const w=e.target.closest(".app-window"),name=$("#gameName",w).value.trim(),url=$("#gameUrl",w).value.trim();try{const u=new URL(url);if(!["https:","http:"].includes(u.protocol))throw 0;if(name){state.customGames.push({name,url:u.href});saveState();renderGames(w);$("#gameName",w).value="";$("#gameUrl",w).value="";}}catch{alert("Please enter a valid http or https game URL.");}}
      if(e.target.id==="addEvent"){const w=e.target.closest(".app-window"),name=$("#eventName",w).value.trim(),date=$("#eventDate",w).value;if(name&&date){state.events.push({name,date});saveState();renderEvents(w);$("#eventName",w).value="";}}
      if(e.target.id==="openMail"){const w=e.target.closest(".app-window"),to=$("#mailTo",w).value,subject=$("#mailSubject",w).value,body=$("#mailBody",w).value;location.href=`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;}
      if(e.target.id==="openTab"){const u=$("#browserUrl",e.target.closest(".app-window")).value;try{window.open(new URL(u).href,"_blank","noopener");}catch{alert("Enter a valid website URL.");}}
      if(e.target.id==="startTimer"){const w=e.target.closest(".app-window"),mins=Math.max(1,Math.min(240,Number($("#timerMinutes",w).value)||5)),end=Date.now()+mins*60000;$("#timerStatus",w).textContent=`Timer running: ${mins} minute(s).`;const t=setInterval(()=>{const left=end-Date.now();if(left<=0){clearInterval(t);$("#timerStatus",w).textContent="Timer complete!";notify("Timer complete","Your Nova timer has finished.");}else $("#timerStatus",w).textContent=`${Math.ceil(left/1000)} seconds remaining`;},1000);}
      if(e.target.id==="focusWindowToggle")toggleFocus();
    });
    document.addEventListener("input",e=>{
      if(e.target.id==="notesArea"){state.notes=e.target.value;saveState();$("#notesSaved",e.target.closest(".app-window")).textContent="Saved locally ✓";}
      if(e.target.id==="editorArea"){state.editorText=e.target.value;saveState();}
    });
    document.addEventListener("change",e=>{
      if(e.target.id==="mediaFile"){const f=e.target.files[0];if(!f)return;const url=URL.createObjectURL(f),area=$("#mediaArea",e.target.closest(".app-window"));area.innerHTML=f.type.startsWith("video/")?`<video controls class="media-preview" src="${url}"></video>`:`<audio controls src="${url}"></audio>`;}
      if(e.target.id==="pdfFile"){const f=e.target.files[0];if(!f)return;const url=URL.createObjectURL(f);$("#pdfArea",e.target.closest(".app-window")).innerHTML=`<iframe class="browser-frame" title="PDF preview" src="${url}"></iframe>`;}
    });
    $("#assistantInput").addEventListener("keydown",e=>{if(e.key==="Escape")hide($("#assistantPanel"));});
  }

  async function checkForUpdate(manual=false){
    const status=$("#updateStatus");
    try{
      const response=await fetch(`${VERSION_FILE}?t=${Date.now()}`,{cache:"no-store"});
      if(!response.ok)throw new Error("Version file not available");
      const data=await response.json();
      if(!data.version){if(status)status.textContent=`Current build: ${BUILD_VERSION}`;return;}
      if(data.version!==BUILD_VERSION){
        if(status)status.textContent=`Update available: ${data.version}. Nova will refresh once to load the new build.`;
        const guardKey="nova-reloaded-to-"+data.version;
        if(sessionStorage.getItem(guardKey)!=="1"){
          sessionStorage.setItem(guardKey,"1");
          setTimeout(()=>location.reload(),1200);
        }
      }else if(status){status.textContent=`Nova OS is up to date · ${BUILD_VERSION}`;}
    }catch{
      if(status)status.textContent=`Current build: ${BUILD_VERSION}. Add a version.json file when publishing updates.`;
      else if(manual)notify("Update check unavailable","A version.json file has not been published yet.");
    }
  }

  function finishBoot(){if(bootDone)return;bootDone=true;hide($("#bootScreen"));show($("#desktop"));applyState();updateClock();setInterval(updateClock,1000);}
  function boot(){
    setupEvents();
    setInterval(()=>checkForUpdate(false),45000);
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(reduced||sessionStorage.getItem("novaBootSeen")){finishBoot();}
    else{setTimeout(()=>{if(!bootDone)finishBoot();},2300);sessionStorage.setItem("novaBootSeen","1");}
  }
  // Global delegated handlers for app-specific actions.
  document.addEventListener("submit",e=>{
    if(e.target.id==="browserForm"){e.preventDefault();const w=e.target.closest(".app-window"),raw=$("#browserUrl",w).value;try{const u=new URL(/^https?:\/\//i.test(raw)?raw:"https://"+raw);$("#browserFrame",w).src=u.href;}catch{alert("Please enter a valid website address.");}}
  });
  // File chooser for Gallery: keep previews separate from the generic file list.
  document.addEventListener("click",e=>{
    if(e.target.id==="galleryImport"){
      const input=document.createElement("input");input.type="file";input.accept="image/*";input.multiple=true;
      input.onchange=()=>{const grid=$("#galleryGrid",e.target.closest(".app-window"));[...input.files].forEach(f=>{const url=URL.createObjectURL(f),img=document.createElement("img");img.src=url;img.alt=f.name;img.title=f.name;grid.appendChild(img);});};input.click();
    }
  });
  boot();
})();