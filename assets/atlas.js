function cluster(){
  return L.markerClusterGroup({maxClusterRadius:42,animate:false,showCoverageOnHover:false,
    iconCreateFunction:g=>{
      const n=g.getChildCount(),s=n>99?52:n>9?43:34;
      return L.divIcon({className:"groupDot",iconSize:[s,s],html:String(n)});
    }});
}
function focusPoint(p){
  map.stop();
  map.setView([p.lat,p.lng],p.type==="hub"?10:12,{animate:false});
  L.popup({maxWidth:340,maxHeight:Math.max(130,map.getSize().y-130)})
    .setLatLng([p.lat,p.lng]).setContent(buildPopupHtml(p)).openOn(map);
}
function initStudioMap(){
  const d=el("atlasDetail");
  el("group").onclick=()=>{
    const grouped=!!markersLayer.getVisibleParent;
    map.closePopup();
    map.removeLayer(markersLayer);
    markersLayer.clearLayers();
    markersLayer=(grouped?L.layerGroup():cluster()).addTo(map);
    Object.values(markerById).forEach(m=>markersLayer.addLayer(m));
    el("group").setAttribute("aria-pressed",String(!grouped));
  };
  el("belts").onclick=()=>{
    const hubs=MAP_DB.points.filter(p=>p.type==="hub");
    el("clearFiltersBtn").click();
    map.stop();
    document.querySelector('[data-type="hub"]').click();
    map.fitBounds(hubs.map(p=>[p.lat,p.lng]),{padding:[30,30]});
    if(markersLayer.getVisibleParent)el("group").click();
    openSheet(d,"全国产业带 · "+hubs.length+" 处",'<p>地图已切换至产区。选择产业带定位，或关闭此窗口查看全国分布。</p>'+hubs.map(p=>`<button class="belt" data-place="${p.id}"><b>${esc(p.name)} ↗</b><br>${esc(p.materials)}</button>`).join(""));
  };
  document.addEventListener("click",e=>{
    const t=e.target.closest("[data-profile],[data-place]");
    if(!t)return;
    const p=MAP_DB.points.find(x=>x.id===(t.dataset.profile||t.dataset.place));
    if(t.dataset.place){d.close();focusPoint(p);return}
    const ev=evidence[p.name]||evidence[p.brand];
    let review;
    try{review=JSON.parse(localStorage.getItem("cn_studio_v2"))?.reviews?.[p.name]}catch{}

    openSheet(d,p.name,`<p class="eyebrow">${esc(p.region)}　 /　${esc(p.id)}</p>
      <h3>${p.type==="hub"?"产区与集散市场":esc(review?.role||roles(p.role).join(" · "))}</h3>
      <p>${esc(p.role)}</p><p>${esc([p.prov_zh,p.city_zh,p.town_zh].join(" · "))}（区域示意）</p>
      <h3>产品与服务</h3><p>${esc(p.materials)}</p><p>${esc(p.products)}</p>
      <h3>联系与来源</h3><p>${esc(p.phone)}</p>${link(p.website,"网站资料")}
      <p>${ev?esc(ev[0])+" · 网页查阅 "+esc(ev[1])+" "+link(ev[2],"原始来源"):"未匹配名录记录，身份与联系方式待核"}</p>
      ${review?`<p>本机核验 ${esc(review.date)} · ${esc(review.note)}</p>`:""}
      ${p.type!=="hub"?'<a class="primary" href="catalog.html?view=suppliers&q='+encodeURIComponent(p.name)+'">查询供应商名录 →</a>':""}`);
  });
}
