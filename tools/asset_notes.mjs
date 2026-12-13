// A model specification is not field evidence. Keep the four ratings explicit.
export function assetNotes(sites,entry) {
 const core=['library-main','boya-bridge','dexin-pavilion','motto-tower']
 const blocks=['juyuan-dorms','lanyuan-dorms','zhuyuan-dorms','meiyuan-dorms']
 const groups={
   central_landmark:'M / A / W',teaching_humanities:'M / W',teaching_science:'M / W',
   living_dorm:'M / D / W',living_canteen:'M / D',commerce_service:'M / D',
   sports_venue:'M / A / P',gate_infrastructure:'M / O'
 }
 const lines=['# 模型台账','',
   '由 npm run geo 从场景登记表导出。坐标为相对图书馆的东、南向米数。Y 轴高程以场地为零。标注的层数、高度、外墙材料和构造均为当前模型设定，包含旧版假设，实景楼层与证据缺口以[区域核对卡](RESEARCH_SOURCES.md)为准。导览落脚点只代表游戏中可站立位置。','',
   '评级依次为位置、结构、立面、画面。位置是相邻关系，结构是体块与开口，立面是窗墙与材料外观。中表示至少有图或照片支持显著特征，低表示仅有线索或沿用估计。画面分为可对照、示意、待拍，表示本轮审看程度。M 等索引对应[参考库](RESEARCH_SOURCES.md)首表，表示区域对照资料。每一项仍需现场测量。','']
 for(const b of sites){
   const id=b.id,arch=b.architecture,dim=b.dimensions,at=entry(id)
   const uncertain=['graduate-dorms','julan-bridge','parcel-stations','central-parcel-station'].includes(id)
   const second=['main-gate','innovation-bldg','meiyuan-canteen','commercial-center','science-north'].includes(id)
   const form=['north-stadium','gymnasium','heyiwei-stream','zhishan-lake','zhonghuan-overpass','rongxuan-apartments'].includes(id)
   const ratings=id==='culture-gallery'?'中 / 中 / 中 / 可对照':core.includes(id)?'中 / 中 / 中 / 可对照':uncertain?'低 / 低 / 低 / 示意':
     second?'中 / 中 / 中 / 示意':blocks.includes(id)||form?'中 / 中 / 低 / 示意':'中 / 低 / 低 / 待拍'
   const evidence={
     'culture-gallery':'M / W / 校园风景《文化长廊》及招生网 2019 航拍，详见文化长廊专项记录',
     'julan-bridge':'校园记忆，W 仅供查看水系', 'xue4-gate':'M / 校友会交通图文',
     'graduate-dorms':'P / 校方开工新闻，具体用途待核', 'zhonghuan-overpass':'M / V / D',
     'commercial-center':'M / D / W','rongxuan-apartments':'M / W',
     'parcel-stations':'沿用旧工程，缺少定位资料','central-parcel-station':'沿用旧工程，缺少定位资料',
     'heyiwei-stream':'M / W / 人民网水系报道','campus-clinic':'M / 学院迎新指引'
   }[id] ?? (groups[b.zone]+(core.includes(id)||second?' / C':''))
   const type=['heyiwei-stream','zhishan-lake'].includes(id)?'水系范围见 GeoJSON':
     '约 '+dim.length+' × '+dim.width+' m，高 '+dim.height+' m，'+dim.floors+' 层'
   lines.push('## '+b.shortName+' · '+id,'',
     '- '+b.name+'。参考 '+evidence+'。评级 '+ratings+'。',
     (id==='culture-gallery'?'- 理北段索引点 (':'- 模型中心 (')+b.meterPos.x+', '+b.meterPos.z+')，导览落点 ('+at.x.toFixed(1)+', '+at.z.toFixed(1)+')，绕 Y 轴 '+b.rotationY.toFixed(2)+' rad。'+type+'。',
     '- 轮廓与屋顶按模型记录为'+arch.footprintType+'、'+arch.roofStructure+'。',
     '- 立面设定为'+arch.facadeMaterial+'。参考色 '+arch.facadeColors.join(' / ')+'。开窗设定为'+arch.windowPattern+'。',
     '- '+b.description,'')
 }
 return lines.join('\n')
}
