import React,{useState} from 'react'
import {accessProfile,avatars,slots} from './profiles'

export default function Profiles({active,onChange,status,collapsed=false}){
  const [id,select]=useState(0)
  const [password,setPassword]=useState('')
  const [file,setFile]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  let used
  try { used=slots() } catch { return <p>Device profiles need browser storage. Enable it and reload, or use online sign-in.</p> }
  async function submit(e){
    e.preventDefault()
    setBusy(true)
    setError('')
    try{
      if(file?.size>600000)throw Error()
      const account=await accessProfile(id,password,used[id]?'open':file?'import':'create',await file?.text())
      setPassword('')
      setFile(null)
      onChange(account)
    }catch{setError('Check your passphrase, browser storage and any backup file.')}
    finally{setBusy(false)}
  }
  async function backup(){
    try {
      const text=await active.backup()
      const link=document.createElement('a')
      link.download='kando-study.json'
      const url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
      link.href=url
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),5000)
    } catch { setError('Unable to export. Check device storage.') }
  }
  return <details className="pm-panel" open={!active&&!collapsed}>
    <summary>{active?avatars[active.id]+' · '+status:'Sign in or create a device profile'}</summary>
    {active?<div>
      <p>Only this browser has your saved picture practice. Save an encrypted copy to take your progress to another device.</p>
      <button onClick={backup}>Download backup</button>
      <button onClick={()=>onChange(null)}>Lock profile</button>
      <button onClick={async()=>{
        if(!window.confirm('Erase this learner’s picture progress from this browser?'))return
        try{await active.erase();onChange(null)}catch{setError('Profile changed. Reopen it before deleting.')}
      }}>Erase profile</button>
    </div>:<form onSubmit={submit}>
      <p>Pick a character instead of sharing your name. This device remembers your picture cards, quizzes and study positions. Reopen the same profile when switching activities. No email needed.</p>
      <label>Character <select disabled={busy} value={id} onChange={e=>{select(Number(e.target.value));setPassword('');setFile(null);setError('')}}>
        {avatars.map((name,i)=><option key={name} value={i}>{name} · {used[i]?'Saved':'New'}</option>)}
      </select></label>
      <label>Passphrase <input required minLength={8} maxLength={128} autoComplete="off" type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <p>Use eight or more characters. Ask a grown-up to help you remember. A lost passphrase cannot be reset. Clearing browser data removes profiles.</p>
      {!used[id] && <label key={id}>Optional encrypted backup <input type="file" accept=".json" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>}
      <button disabled={busy} className="pm-dark">{busy?'Opening…':used[id]?'Open profile':file?'Restore profile':'Create learner account'}</button>
    </form>}
    {error&&<p role="alert">{error}</p>}
  </details>
}
