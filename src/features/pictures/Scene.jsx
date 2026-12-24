import React from 'react'
const cache=new Map()
function picture(art,name){
  if(!cache.has(name))cache.set(name,'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72">'+art[name]+'</svg>'))
  return cache.get(name)
}
export default function Scene({card,art,hide=false}){
  const [actor,focus,prop,...path]=card.scene
  const x=[94,135,70,154,102,124][card.index%6]
  const y=[46,39,55,43,48,37][card.index%6]
  const sprite=(pic,left,top,w,angle=0)=><image href={picture(art,pic)} x={left} y={top} width={w} height={w} transform={'rotate('+angle+' '+(left+w/2)+' '+(top+w/2)+')'}/>
  if(card.flag)return <figure className="pm-scene">
    <svg viewBox="0 0 380 188" role="img" aria-label="Reference book and bookmark">
      <rect width="380" height="188" rx="20" fill="#eff4f7"/>
      {sprite(actor,112,20,152)}{sprite(prop,223,39,42)}
    </svg>
  </figure>
  const indoors=['open-book','pencil','books','school','laptop','memo','chair','calendar','bed','briefcase','door','teacher'].includes(focus)
  const coast=['water-wave','fish','anchor','ship','sailboat','droplet','bridge-at-night','dolphin','whale','person-swimming'].includes(focus)
  return <figure className="pm-scene">
    <svg viewBox="0 0 380 188" role="img" aria-label={'Picture puzzle with '+actor+', '+focus.replaceAll('-',' ')+' and '+prop.replaceAll('-',' ')}>
      <rect width="380" height="188" rx="20" fill={['#ffe1de','#daeff9','#fff0c9','#d7f4ec','#f0e3ff'][card.index%5]}/>
      {indoors?<g>
        <rect x="24" y="17" width="150" height="94" rx="9" fill="#99d8ed" stroke="#fff" strokeWidth="7"/>
        <path d="M25 82 Q59 42 90 83 T174 71 V109H25Z" fill="#76b8a5"/>
        <path d="M98 20V108M28 63H170" stroke="white" strokeWidth="5"/>
        <path d="M0 133H380V168Q380 188 360 188H20Q0 188 0 168Z" fill="#eebd93"/>
        <path d="M0 150H380M2 170H378" stroke="#dfa680" strokeWidth="3"/>
      </g>:coast?<g>
        <circle cx="64" cy="51" r="28" fill="#ff987e"/>
        <path d="M0 112Q44 91 96 112T190 112T286 112T380 112V168Q380 188 360 188H20Q0 188 0 168Z" fill="#57acc8"/>
        <path d="M0 128Q44 107 96 128T190 128T286 128T380 128M20 152Q64 131 116 152T210 152T306 152" fill="none" stroke="white" strokeWidth="4"/>
      </g>:<g>
      <circle cx="288" cy="62" r="41" fill="#ff987e"/>
      <path d="M0 159 95 46l31 38 22-26 74 87 80-45 78 35v53H0Z" fill="#8ba7ce"/>
      <path d="m65 82 30-36 30 37-25-9-9 12-9-8Z" fill="#fff"/>
      <path d="M0 116Q65 83 185 136T380 109V188H0Z" fill="#66b8a8"/>
      <path d="M0 158Q120 114 190 143T380 142V188H0Z" fill="#fff7e6"/>
      <path d="M42 168Q235 122 346 167" fill="none" stroke="#edbc8d" strokeWidth="4" strokeDasharray="7 11"/>
      </g>}
      <ellipse cx={x+47} cy="158" rx="53" ry="9" fill="#263456" opacity=".14"/>
      {sprite(prop,18,91,61,-14)}
      {sprite(actor,x,y+7,106,card.index%2?-9:7)}
      <path d="M221 109 209 125 237 117" fill="white"/>
      <circle cx="277" cy="83" r="69" fill="#fff" stroke="#fff5f5" strokeWidth="4"/>
      {sprite(focus,222,28,110)}
      <g fill="#fff"><path d="m49 24 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/><path d="m339 70 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/></g>
    </svg>
    <ol className="pm-path" aria-label="Sound pictures in order">
      {path.map((icon,i)=><li key={i}><img alt={card.clue[i]} src={picture(art,icon)}/>{!hide&&<b lang="ja">{card.beats[i]}</b>}</li>)}
    </ol>
  </figure>
}
