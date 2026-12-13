const el=id=>document.getElementById(id);
function roles(raw=""){
  const a=[];
  if(/制造|生产|厂家|工厂|加工厂/.test(raw)&&!/候选|待核/.test(raw))a.push("生产厂家");
  if(/品牌|运营/.test(raw))a.push("品牌运营线索");
  if(/代理|经销|批发|分销/.test(raw))a.push("代理 / 经销");
  return a.length?a:["角色待核"];
}
function link(url,label){
  return /^https?:\/\//i.test(url)?`<a class="out" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:"";
}
function openSheet(d,title,html){
  d.innerHTML=`<header class="sheetHeading"><h2>${esc(title)}</h2><button aria-label="关闭" onclick="this.closest('dialog').close()">×</button></header><div class="sheetContent">${html}</div>`;
  if(!d.open)d.showModal();
  d.scrollTop=0;
}
