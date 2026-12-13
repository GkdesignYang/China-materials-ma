const material=code=>DB.materials.find(m=>m.code===code);
const key="cn_studio_v2";
const emptyProject=name=>({name,qty:{},loss:{},choice:{},quotes:{},region:0});
let book,project;
function persist(){
  project.qty=state.shortlist;
  try{localStorage.setItem(key,JSON.stringify(book))}
  catch{showToast("浏览器未保存，请导出清单")}
}
function activate(i){
  book.current=i;
  project=book.projects[i];
  state.shortlist=project.qty;
  el("projectRegionSelect").selectedIndex=project.region;
  state.projectFactor=Number(el("projectRegionSelect").value);
  updateShortlistBadges();
}
function startStudio(){
  try{book=JSON.parse(localStorage.getItem(key))}catch{}
  if(!book)book={projects:[{...emptyProject("默认项目"),qty:state.shortlist}],current:0,reviews:{}};
  activate(book.current);
  el("view-shortlist").firstElementChild.insertAdjacentHTML("afterend",'<div class="actions" id="projects"></div>');
  el("projectRegionSelect").onchange=e=>{
    project.region=e.target.selectedIndex;
    state.projectFactor=Number(e.target.value);
    persist();renderShortlist();
  };
  el("role").onchange=el("trust").onchange=renderSuppliers;
  el("cases").onclick=gallery;
  el("compareNow").onclick=()=>{
    const list=getFilteredMaterials();
    if(!list.length)return showToast("当前没有匹配的材料");
    openSheet(el("sheet"),"选择需要比较品牌的材料",list.map(m=>
      `<button class="belt" data-versus="${m.code}">${m.code}　${esc(m.name)} · ${esc(m.price_text)} →</button>`).join(""));
  };
  el("clearShortlistBtn").onclick=()=>{
    if(!confirm("清空当前项目材料？已录报价仍保留。"))return;
    state.shortlist={};saveShortlist();renderShortlist();
  };
  el("exportShortlistBtn").onclick=exportBudget;
  el("shortlistContainer").oninput=e=>{
    const t=e.target,c=t.dataset.qtyCode||t.dataset.loss;
    if(!c)return;
    const v=Math.max(0,Number(t.value)||0);
    (t.dataset.loss?project.loss:state.shortlist)[c]=v;
    persist();totals();
  };
  el("shortlistContainer").onchange=e=>{
    const t=e.target;
    if(t.matches("input"))t.value=t.dataset.loss?project.loss[t.dataset.loss]:state.shortlist[t.dataset.qtyCode];
  };
}
function routeStudio(){
  const params=new URLSearchParams(location.search),v=params.get("view");
  if(v==="suppliers")state.suppQuery=el("suppSearch").value=params.get("q")||"";
  switchView(["suppliers","shortlist","electrical","hubs","series"].includes(v)?v:"materials");
}
const money=v=>"¥"+v.toLocaleString("zh-CN",{maximumFractionDigits:2});
function cost(c){
  const m=material(c),i=project.choice[c],candidate=m.candidates[i],price=project.quotes[c]?.[i];
  const amount=state.shortlist[c]*(1+(project.loss[c]||0)/100);
  const quoted=Number.isFinite(price);
  const [low,high]=[m.price_low,m.price_high].map(p=>Math.round(amount*(quoted?price:p*state.projectFactor)*100)/100);
  return {low,high,amount,brand:candidate?.brand||"未定品牌",price:quoted?price:"",quoted};
}
const range=(l,h)=>l===h?money(l):money(l)+" – "+money(h);
function totals(){
  let a=0,b=0;
  for(const c of Object.keys(state.shortlist)){
    const {low,high}=cost(c);
    a+=low;b+=high;
    el("sum"+c).textContent=range(low,high);
  }
  el("shortlistBudgetRange").textContent=range(a,b);
}
function renderShortlist(){
  el("projects").innerHTML=`<select id="projectId" aria-label="当前项目">${book.projects.map((p,i)=>`<option value="${i}" ${i===book.current?"selected":""}>${esc(p.name)}</option>`).join("")}</select><button id="addProject">＋ 新建项目</button><button id="rename">重命名</button><small>仅保存于此浏览器</small>`;
  el("projectId").onchange=e=>{activate(+e.target.value);persist();renderShortlist()};
  el("addProject").onclick=el("rename").onclick=e=>{
    const add=e.target.id==="addProject",n=prompt("项目名称",add?"":project.name)?.trim();
    if(!n)return;
    if(add){book.projects.push(emptyProject(n));activate(book.projects.length-1)}
    else project.name=n;
    persist();renderShortlist();
  };
  el("shortlistContainer").innerHTML=Object.keys(state.shortlist).map(c=>{
    const m=material(c),r=cost(c);
    return `<div class="budgetRow"><div><small>${c} / ${esc(m.system)}</small><h3>${esc(m.name)}</h3>
    <button class="out" data-versus="${c}">${esc(r.brand)} · 比价选型 →</button>
    <p>${r.quoted?"到场报价 "+money(r.price)+" / "+esc(m.unit):"参考 "+esc(m.price_text)}</p></div>
    <label>工程量 · ${esc(m.unit)}<input type="number" step="any" min="0" data-qty-code="${c}" value="${state.shortlist[c]}"></label>
    <label>损耗 %<input type="number" min="0" step="any" data-loss="${c}" value="${project.loss[c]||0}"></label>
    <b id="sum${c}"></b><button data-remove="${c}">移除</button></div>`;
  }).join("")||'<button class="primary" onclick="switchView(\'materials\')">从材料库添加 →</button>';
  totals();
}
function exportBudget(){
  if(!Object.keys(state.shortlist).length)return showToast("请先添加材料");
  const lines=Object.keys(state.shortlist).map(c=>{
    const m=material(c),r=cost(c);
    return [project.name,c,m.name,r.brand,m.unit,state.shortlist[c],project.loss[c]||0,+r.amount.toFixed(5),m.price_text,r.price,r.quoted?1:state.projectFactor,r.low,r.high,m.spec,m.national_hubs];
  });
  const sum=i=>+lines.reduce((a,l)=>a+l[i],0).toFixed(2);
  lines.push(["合计",...Array(10).fill(""),sum(11),sum(12),"",""]);
  downloadCSV(project.name+"-材料预算.csv",["项目","编号","材料","选用品牌","单位","工程量","损耗%","采购量","参考价","到场报价","计价系数","下限","上限","规格","产区"],lines);
}
let lastCode;
const selected={};
function compare(m,pick){
  lastCode=m.code;
  const c=m.code,cs=m.candidates;
  const ids=selected[c]??=[...new Set([project.choice[c]??0,...["高档","中档","经济档"].map(t=>cs.findIndex(x=>x.tier===t))])].filter(i=>i>=0).slice(0,3);
  if(pick!==undefined&&!ids.includes(pick)){if(ids.length>=4){if(!confirm("对比栏已满，用这个品牌替换最后一个品牌？"))return;ids.pop()}ids.unshift(pick)}
  const quotes=project.quotes[c]??={};
  const row=(name,fn)=>`<tr><th>${name}</th>${ids.map(i=>`<td>${fn(cs[i],i)}</td>`).join("")}</tr>`;
  openSheet(el("sheet"),"品牌对比 · "+m.name,`
    <p>${esc(project.name)}　 /　材料参考 ${esc(m.price_text)}　 /　品牌到场价请按相同规格、单位和税费口径填写。</p>
    <p>${esc(m.spec)}</p>
    <div class="actions"><select id="addBrand" aria-label="添加品牌"><option value="">＋ 添加品牌（最多四个）</option>${cs.map((x,i)=>ids.includes(i)?"":`<option value="${i}">${esc(x.tier+" · "+x.brand)}</option>`).join("")}</select></div>
    <div class="scrollTable"><table>
    ${row("品牌",(x,i)=>`<b>${esc(x.brand)}</b> <button data-drop="${i}" aria-label="移除品牌">×</button>`)}
    ${[["档位","tier"],["配置","config"],["供货角色","role"],["主体","entity"],["产地","origin"],["渠道","channel"]].map(([k,p])=>row(k,x=>esc(x[p]))).join("")}
    ${row("资料",x=>esc(x.evidence)+" "+link(x.source_url,"查看"))}
    ${row("到场价 / "+esc(m.unit),(x,i)=>`<input type="number" aria-label="${esc(x.brand)}报价" min="0" step="any" placeholder="待询价" data-quote="${i}" value="${quotes[i]??""}">`)}
    ${row("采购",(x,i)=>`<button class="primary" data-use="${i}">${project.choice[c]===i&&Object.hasOwn(state.shortlist,c)?"已选 · 查看预算":"选入项目"}</button>`)}
    </table></div><p>关闭后保留报价。切换材料可在对应技术卡中点击「品牌对比与报价」。</p>`);
  el("addBrand").onchange=e=>{
    if(e.target.value==="")return;
    if(ids.length===4){alert("请先移除一个品牌");e.target.value="";return}
    ids.push(+e.target.value);compare(m);
  };
  el("sheet").querySelectorAll("[data-quote]").forEach(t=>t.oninput=()=>{
    if(t.value!==""&&+t.value>=0)quotes[t.dataset.quote]=+t.value;
    else delete quotes[t.dataset.quote];
    persist();if(state.view==="shortlist")renderShortlist();
  });
}
function budget(){
  el("sheet").close();el("closeModalBtn").click();switchView("shortlist");
}
const record=s=>book.reviews[s["企业或品牌"]]||{};
const supplierRoles=s=>record(s).role?[record(s).role]:roles(s["供货角色"]);
const trust=s=>record(s).date?"人工核验记录":s["核查状态"].includes("已核")?"原库有核查记录":"资料待复核";
function supplierBadge(s){
  const r=record(s);
  return `<div class="proof"><b>${esc(supplierRoles(s).join(" · "))}</b> / ${trust(s)}
  <p>网页查阅 ${esc(s["网页查阅日期"])} · ${esc(s["核查状态"])}</p>
  <p>人工核验 ${esc(r.date||"未记录")}　${esc(r.note)}</p>
  <button class="out" data-review="${DB.suppliers.indexOf(s)}">查看来源 / 登记核验 →</button></div>`;
}
function review(s){
  const r=record(s),now=new Date(),today=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  openSheet(el("sheet"),s["企业或品牌"],`<p>原始角色 · ${esc(s["供货角色"])}　${link(s["联系方式来源"],"联系来源")}</p>
    <p>分类按原库角色关键词推断。登记前请核对生产主体或经销授权。记录保存在本机。</p>
    <form id="review"><label>核验角色<select name="role"><option value="">保留原分类</option>${["生产厂家","品牌运营商","代理 / 经销","角色待核"].map(x=>`<option ${r.role===x?"selected":""}>${x}</option>`).join("")}</select></label>
    <label>实际核验日期<input name="date" type="date" required max="${today}" value="${esc(r.date)}"></label>
    <label>依据与结论<input name="note" required maxlength="250" value="${esc(r.note)}" placeholder="填写资料来源、核验范围和结果"></label>
    <button class="primary">保存核验记录</button></form>`);
  el("review").onsubmit=e=>{
    e.preventDefault();
    const result=Object.fromEntries(new FormData(e.target));
    if(!result.note.trim())return;
    book.reviews[s["企业或品牌"]]=result;persist();el("sheet").close();renderSuppliers();
  };
}
const isCase=m=>/案例|实景|工程实例|project/i.test(m.pic_title);
function gallery(){
  const list=DB.materials.filter(isCase);
  openSheet(el("sheet"),"工程案例 · "+list.length+" 项",'<p>按原始图片标题归类。点击进入对应材料技术卡，原图与场景说明以来源页为准。</p><div class="gallery">'+list.map(m=>`<button data-case="${m.code}"><img src="${m.img}" alt="${esc(m.name)}"><b>${esc(m.name)}</b><p>${esc(m.pic_title)}</p></button>`).join("")+'</div>');
}
function photo(m){
  openSheet(el("sheet"),m.name,`<h3>${isCase(m)?"工程案例":"产品与品类参考"}</h3>
  ${m.img?`<img class="photo" src="${m.img}" alt="${esc(m.name)}">`:"暂无内嵌照片"}
  <p>${esc(m.pic_title)}</p><p>${esc(m.pic_scope)}</p>${link(m.pic_url,"查看图片来源")} <button class="out" id="allPhotos">浏览工程案例 →</button>`);
  el("allPhotos").onclick=gallery;
}
function nodeDetail(m){
  const groups=[
    [/微水泥/,"保护面层|微水泥饰面|配套底涂与增强层|找平基层","阴阳角、分格缝及防水交界"],
    [/地毯|地垫/,"毯面与背衬|固定或粘结界面|找平层|地面基层","门口压条、拼缝方向与相邻地材高差"],
    [/地板|弹性地材|地坪|水磨石/,"地面完成层|铺装或结合界面|基层处理|结构楼面","伸缩缝、踢脚和门槛标高"],
    [/吊顶|天花|石膏板|检修口/,"可见面层|板材或收边件|支承体系|上部连接界面","检修空间、灯具及风口交界"],
    [/玻璃|隔断|门窗/,"玻璃或门扇|垫块与密封界面|边框与五金|洞口基层","收口、启闭间隙与五金定位"],
    [/灯具|照明|光电|机电/,"设备面板|安装配件|预留空间|安装基层","开孔、散热、供电与检修"],
    [/家具|工位|布艺|窗饰/,"可见饰面|部件接合|支承或固定|现场交界","开启范围、设备接口、完成面保护"],
    [/涂料|涂层|壁纸|墙布|艺术漆/,"面层|底涂或配套胶|找平层|墙面基层","边角、分色与不同基层交界"],
    [/石材|瓷砖|岩板|陶瓷|石与人造石/,"石材或砖面|接缝与边部|粘结或连接体系|安装基层","排版、拼缝、阳角与变形缝"],
    [/金属|木作|挂板|饰面板/,"可见面板|折边或封边|固定与支承|安装基层","分格、阴阳角、开孔与检修"]
  ];
  const g=groups.find(([re])=>re.test(m.name))||groups.find(([re])=>re.test(m.system));
  const layers=g?g[1].split("|"):["成品表面","接合部位","安装界面","现场条件"];
  openSheet(el("sheet"),m.code+" · 节点协调",`<p>从完成面到基层的接口示意，非比例施工详图。实际构造、厚度和固定方式以经确认的系统图为准。</p>
  <div class="sectionCut">${layers.map((t,i)=>`<div><i></i>0${i+1}　${t}</div>`).join("")}</div>
  <h3>重点衔接</h3><p>${g?g[2]:"结合材料用途确认安装边界、相邻材料及交付条件"}</p>
  <h3>规格参数</h3><p>${esc(m.spec)}</p><h3>验样与交付</h3><p>${esc(m.inspection)}</p>${link(m.candidates.find(x=>x.source_url)?.source_url,"查阅候选资料")}`);
}
document.addEventListener("click",e=>{
  const t=e.target.closest("button");if(!t)return;
  const a=t.dataset,m=material(lastCode);
  if(a.versus)compare(material(a.versus));
  if(a.pick!==undefined)compare(material(a.code),+a.pick);
  if(a.drop!==undefined){selected[lastCode]=selected[lastCode].filter(i=>i!==+a.drop);compare(m)}
  if(a.use!==undefined){
    project.choice[lastCode]=+a.use;
    state.shortlist[lastCode]??=1;
    saveShortlist();budget();
  }
  if(a.budget!==undefined)budget();
  if(a.remove)toggleShortlist(a.remove);
  if(a.review!==undefined)review(DB.suppliers[+a.review]);
  if(a.case){el("sheet").close();openMaterialModal(a.case)}
  if(a.photo)photo(material(a.photo));
  if(a.node)nodeDetail(material(a.node));
});
