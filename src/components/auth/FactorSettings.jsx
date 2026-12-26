import React,{useState} from 'react'
import {get,post} from '../../api/client'

export default function FactorSettings(){
  const [available,setAvailable]=useState(true)
  const [enabled,setEnabled]=useState(null)
  const [password,setPassword]=useState('')
  const [code,setCode]=useState('')
  const [setup,setSetup]=useState(null)
  const [done,setDone]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function run(action){
    setBusy(true)
    setError('')
    try {
      if(action==='status') {
        const status=await get('/privacy/factor')
        setAvailable(status.available !== false)
        return setEnabled(status.enabled)
      }
      const data=await post('/privacy/factor',{action,password,code,ticket:setup?.ticket})
      if(action==='start') return setSetup(data)
      setDone(data)
      setSetup(null)
      setPassword('')
      setCode('')
    } catch(e){setError(e?.message || 'Could not update two-step sign-in. Check your password and code.')}
    finally {setBusy(false)}
  }
  return <section className="space-y-3 border-t py-4">
    <h3 className="font-semibold">Two-step sign-in</h3>
    {!available && !enabled ? <p role="status">Authenticator setup is currently unavailable.</p> : done ? <div role="status">
      {done.recovery ? <><p>Enabled. Save this single-use recovery code somewhere private. Using it disables two-step sign-in. It will only appear once.</p>
        <code className="block select-all break-all py-3">{done.recovery}</code></> : <p>Two-step sign-in disabled.</p>}
      <p>All devices have been signed out.</p><a className="block underline py-3" href="/login">Return to sign-in</a>
    </div> : enabled===null ?
      <button disabled={busy} className="underline py-3" onClick={()=>run('status')}>Manage authenticator</button> :
      <form className="space-y-3" onSubmit={e=>{e.preventDefault();run(enabled?'disable':setup?'enable':'start')}}>
        <p>{enabled?'Enabled. Enter your password and a code to disable.':'Use an account password and an authenticator app. Google sign-in will be unavailable while enabled.'} Changing this setting signs out all devices.</p>
        <label className="block">Current password<input autoComplete="current-password" type="password" required className="w-full rounded bg-muted p-3" value={password} onChange={e=>setPassword(e.target.value)}/></label>
        {setup && <p>Add a time-based account in your authenticator within ten minutes using this key. Keep it private. <code className="select-all break-all">{setup.key}</code></p>}
        {(enabled||setup) && <label className="block">Authenticator code<input required autoComplete="one-time-code" maxLength={enabled?32:6} value={code} onChange={e=>setCode(e.target.value.trim())} className="w-full rounded bg-muted p-3"/></label>}
        <button disabled={busy} className="rounded bg-foreground text-background p-3">{enabled?'Disable two-step sign-in':setup?'Verify and enable':'Set up authenticator'}</button>
        <button type="button" disabled={busy} className="p-3" onClick={()=>{setPassword('');setCode('');setSetup(null);setEnabled(null);setError('')}}>Cancel</button>
      </form>}
    {error && <p role="alert">{error}</p>}
  </section>
}
