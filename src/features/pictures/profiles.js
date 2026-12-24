// Device accounts have no email, birth date, public handle or access to adult API routes.
const prefix='kando.pictures.v1.'
const codec=new TextEncoder()
const pack=bytes=>btoa(Array.from(new Uint8Array(bytes),n=>String.fromCharCode(n)).join(''))
const unpack=text=>Uint8Array.from(atob(text),ch=>ch.charCodeAt(0))
const slotKey=id=>prefix+id
export const avatars=['Fox','Panda','Rabbit','Owl','Turtle','Whale','Tiger','Koala']
export function emptyProgress(){
  return {v:1,level:'N5',place:{},known:[],review:[],guided:0,word:0}
}
function validate(data){
  if(!Number.isInteger(data?.guided)||data.guided<0||data.guided>=50||
     !Number.isInteger(data?.word)||data.word<0||data.word>=2000||
     (data.guestLevel!==undefined&&!/^N[1-5]$/.test(data.guestLevel))||
     !Object.hasOwn(data||{},'level')||typeof data.level!=='string'||data?.v!==1 || !/^N[1-5]$/.test(data.level) || !data.place ||
     ![data.known,data.review].every(a=>Array.isArray(a)&&a.length<=7805&&a.every(x=>typeof x==='string'&&x.length<60)) ||
     Array.isArray(data.place) || typeof data.place!=='object' || !Object.values(data.place).every(i=>Number.isInteger(i)&&i>=0&&i<2000))throw Error('Invalid profile')
  return data
}
export function slots(){
  return avatars.map((_,i)=>!!localStorage.getItem(slotKey(i)))
}
async function unlock(password,salt){
  const key=await crypto.subtle.importKey('raw',codec.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function accessProfile(id,password,action,file){
  if(!avatars[id] || !password || !crypto.subtle)throw Error('Use a passphrase and a secure browser')
  const keyName=slotKey(id)
  const current=localStorage.getItem(keyName)
  if((action==='open')!==!!current)throw Error('Check the selected profile')
  const saved=action==='import'?file:current
  if(action==='import' && (!saved || saved.length>600000))throw Error('Check your file')
  const envelope=saved?JSON.parse(saved):null
  const salt=envelope?unpack(envelope.salt):crypto.getRandomValues(new Uint8Array(16))
  if(!envelope && password.length<8)throw Error('Use at least eight characters')
  const key=await unlock(password,salt)
  const data=envelope?validate(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(
    {name:'AES-GCM',iv:unpack(envelope.iv)},key,unpack(envelope.data))))):emptyProgress()
  let expected=current,queue=Promise.resolve()
  function save(next){
    const plain=codec.encode(JSON.stringify(next))
    queue=queue.then(async()=>{
      const iv=crypto.getRandomValues(new Uint8Array(12))
      const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain)
      if(localStorage.getItem(keyName)!==expected)throw Error('Profile changed in another tab')
      const value=JSON.stringify({salt:pack(salt),iv:pack(iv),data:pack(encrypted)})
      localStorage.setItem(keyName,value)
      expected=value
    })
    return queue
  }
  if(!current)await save(data)
  return {id,data,save,
    async backup(){await queue;return expected},
    async erase(){
      await queue
      if(localStorage.getItem(keyName)!==expected)throw Error('Profile changed')
      localStorage.removeItem(keyName)
    }}
}
