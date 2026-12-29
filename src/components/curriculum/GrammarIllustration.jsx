import React from 'react'

// Keep artwork inside image elements. Course paths are never inserted into the DOM as markup.
const cache = new Map()
function sprite(art, name) {
  if (!cache.has(name)) {
    const xml = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72">'+art[name]+'</svg>'
    cache.set(name,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml))
  }
  return cache.get(name)
}

export default function GrammarIllustration({art, sequence, description}) {
  const sky = sequence.includes('full-moon') || sequence.includes('bed')
  const wet = sequence.includes('cloud-with-rain') || sequence.includes('snowflake')
  const distance = sequence.length === 2 ? 164 : 122
  const origin = (400 - distance*(sequence.length-1))/2
  return <svg viewBox="0 0 400 156" className="block w-full rounded-2xl" role="img" aria-label={description}>
    <rect width="400" height="156" fill={sky?'#293754':wet?'#d8e6f2':'#ffefda'}/>
    <circle cx="345" cy="29" r="21" fill={sky?'#fff1c9':wet?'#bccedf':'#ffc5a2'}/>
    <path d="M0 96L76 39L155 103L249 30L399 95V156H0Z" fill={sky?'#515c83':wet?'#a4bfcf':'#c5dbcd'}/>
    <path d="M211 61L249 30L292 49L270 47L260 56L246 48L233 59Z" fill="#fff" opacity=".88"/>
    <path d="M0 96Q86 65 189 101T400 85V156H0Z" fill={sky?'#364c66':wet?'#8fb7b8':'#95c7b4'}/>
    <path d="M0 119Q79 137 196 117T400 128V156H0Z" fill={sky?'#254156':'#66a795'}/>
    {sequence.map((name,i)=>{
      const x=origin+i*distance
      return <g transform={'translate('+x+' 78)'} key={i}>
        <ellipse cy="55" rx="39" ry="5" fill="#163442" opacity=".18"/>
        <circle r="49" fill="#fffdfa" stroke="#ffffff" strokeWidth="3"/>
        <image href={sprite(art,name)} x="-36" y="-36" width="72" height="72"/>
        {i<sequence.length-1 && <g transform={'translate('+distance/2+' 0)'}>
          <circle r="13" fill="#184942"/>
          <path d="M-5 0H5M1 -5L6 0L1 5" stroke="white" fill="none" strokeWidth="2.5" strokeLinecap="round"/>
        </g>}
      </g>
    })}
  </svg>
}
