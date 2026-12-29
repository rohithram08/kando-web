// Run after installing Playwright Chromium. Compare actual raster pixels of
// the standalone illustration, excluding accessibility labels and sound strips.
import { chromium } from '@playwright/test'
import { transformWithEsbuild } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const read = path => JSON.parse(readFileSync('public/data/memory/'+path+'.json','utf8'))
const art = read('art')
const grammar = process.argv.includes('--grammar')
const file = grammar ? 'src/components/curriculum/GrammarIllustration.jsx' : 'src/features/pictures/Scene.jsx'
const {code} = await transformWithEsbuild(readFileSync(file,'utf8'),file,{jsx:'transform',format:'esm'})
const dependency = import.meta.resolve('react')
const source = code.replace(/from ["']react["']/, 'from "'+dependency+'"')
const {default:Scene} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const browser = await chromium.launch()
try {
  let page
  const unique = new Map()
  const cards = grammar
    ? Object.entries(JSON.parse(readFileSync('src/content/practice/grammar-pictures.json','utf8'))).map(([id,sequence])=>({id,sequence}))
    : [5,4,3,2,1].flatMap(n=>read('N'+n))
  for(let i=0;i<cards.length;i+=32){
    if(i%512===0){
      if(page)await page.close()
      page=await browser.newPage()
      console.log('Checking',i,'of',cards.length)
    }
    const group=cards.slice(i,i+32)
    const drawings=group.map(card=>{
      const markup=renderToStaticMarkup(React.createElement(Scene,grammar ? {art,sequence:card.sequence,description:card.id} : {card,art,hide:true}))
      const svg=markup.slice(markup.indexOf('<svg '),markup.indexOf('</svg>')+6)
      return svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')
    })
    const pixels=await page.evaluate(async drawings=>{
      const canvas=document.createElement('canvas')
      canvas.width=190
      canvas.height=94
      const ctx=canvas.getContext('2d')
      return Promise.all(drawings.map(async svg=>{
        const image=new Image()
        image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
        await image.decode()
        ctx.clearRect(0,0,190,94)
        ctx.drawImage(image,0,0,190,94)
        return canvas.toDataURL()
      }))
    },drawings)
    for(const [index,png] of pixels.entries()){
      const id=group[index].id
      const digest=createHash('sha256').update(png).digest('hex')
      assert(!unique.has(digest),'Duplicate illustration '+id+' and '+unique.get(digest))
      unique.set(digest,id)
    }
  }
  assert.equal(unique.size,grammar ? 769 : 7805)
  console.log(unique.size+' distinct rasterized illustrations')
} finally {
  await browser.close()
}
