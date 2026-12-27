import React from 'react'

// Each illustration is an original cue, independent of the Japanese font.
export default function Scene({name}) {
  const square = ['mouth','day','eye','white','hundred','old','early','morning'].includes(name)
  const woods = ['tree','rest','woods','forest'].includes(name)
  const bloom = ['flower','burst'].includes(name)
  const ray = name==='burst'
  return <svg className="ks-scene" aria-hidden="true" viewBox="0 0 340 226" fill="none">
    <circle cx="170" cy="114" r="100" fill="#fff" opacity=".055"/>
    <circle cx="170" cy="114" r="86" stroke="#fce8b9" opacity=".28" strokeDasharray="2 6"/>
    <path d="M12 192Q80 129 180 178T328 182Q163 226 12 192" fill="#77c7aa" opacity=".35"/>
    <path d="M22 191Q115 225 244 165Q271 153 328 183Q170 238 22 191" fill="#8ed3bd" opacity=".35"/>
    <g fill="#ffdf95">{[[50,88],[270,45],[300,105],[95,34]].map(([x,y])=>
      <path key={x} transform={'translate('+x+' '+y+')'} d="M0 -7L2 -2L7 0L2 2L0 7L-2 2L-7 0L-2 -2Z"/>)}</g>
    {square && <g stroke="#fff1d6" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round">
      <g transform={name==='old'?'translate(0 44) scale(1 .86)':name==='morning'?'translate(20 22) scale(.74)':name==='early'?'translate(45 7) scale(.74)':''}>
        <path d="M113 62H227V166H113Z"/>
        {name==='old'&&<path stroke="#ffb371" d="M92 0H248M170 -32V62"/>}
        {name!=='mouth'&&name!=='old'&&<path className="ks-line" stroke="#ffb371" d={name==='eye'?'M114 94H226 M114 133H226':'M114 114H226'}/>}
        {['white','hundred'].includes(name)&&<path stroke="#ffb371" d="M174 34L159 62"/>}
        {name==='hundred'&&<path d="M100 31H240"/>}
        {['early','morning'].includes(name)&&<path stroke="#ffb371" d="M89 197H251M170 166V246"/>}
        {name==='morning'&&<path d="M108 25H232M170 0V62M253 245Q276 222 276 142V19H352V243L330 239M276 89H350M276 155H350"/>}
      </g>
    </g>}
    {woods && <g stroke="#ffe5b5" strokeWidth="6" strokeLinecap="round">
      {(name==='forest'?[[170,81],[115,148],[225,148]]:name==='woods'?[[115,140],[225,140]]:[[name==='rest'?208:170,131]]).map(([x,y])=>
        <g key={x} transform={'translate('+x+' '+y+')'}>
          <path d="M-45 18L-21 -15H-34L0 -73L34 -15H21L45 18Z" fill="#76cbb1" stroke="none"/>
          <path d="M0 -42V44M-24 -15H24M0 -14L-24 10M0 -14L24 10"/>
        </g>)}
      {name==='rest'&&<path d="M146 115L121 150L150 164M132 137L108 169M148 135L174 145M151 94a8 8 0 1 1 1 0"/>}
    </g>}
    {bloom && <g>
      {!ray&&<path d="M170 188V106M170 165Q121 166 120 139Q158 131 170 165M170 175Q217 177 223 138Q181 145 170 175" stroke="#97dfc8" fill="#97dfc8" strokeWidth="6"/>}
      {Array.from({length:ray?16:6},(_,i)=><g key={i} transform={'rotate('+i*(ray?22.5:60)+' 170 91)'}>
        {ray?<path d="M170 33V65M170 22V17" stroke={i%2?'#ffc685':'#f199b1'} strokeWidth="6" strokeLinecap="round"/>:
        <ellipse cx="170" cy="58" rx="20" ry="33" fill={i%2?'#f9a8bd':'#ffcada'}/>}
      </g>)}
      <circle cx="170" cy="91" r="15" fill="#ffda80"/>
    </g>}
    {['peak','lava'].includes(name)&&<><path d="M63 184L151 73H189L277 184Z" fill="#86b9d1"/><path d="M112 122L151 73H189L228 122L193 111L166 130L141 110Z" fill={name==='lava'?'#ff9867':'#fff4e6'}/></>}
    {['fire','flame','lava'].includes(name)&&<g transform={name==='lava'?'translate(103 1) scale(.4)':name==='flame'?'translate(60 62) scale(.65)':''}>
      <path d="M170 183Q77 171 131 78L148 109Q175 74 158 27Q206 60 197 109L219 86Q251 165 170 183" fill="#ff8759"/>
      <path d="M170 183Q123 170 164 117L170 139L186 109Q222 173 170 183" fill="#ffe195"/>
      {name==='flame'&&<path d="M170 41Q109 20 153 -44L160 -23L179 -66Q229 17 170 41" fill="#ffba61"/>}
    </g>}
  </svg>
}
