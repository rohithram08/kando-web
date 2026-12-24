import React,{useState} from 'react'
import {get,put,post,del} from '../../api/client'

// Backup is an explicit action by an approved guardian. Never read the child's
// browser storage here. The encrypted file is created on the learning device.
export default function GuardianBackups(){
  const [slots,setSlots]=useState(null)
  const [approval,setApproval]=useState(null)
  const [busy,setBusy]=useState(false)
  const [message,notify]=useState('')
  async function run(fn){
    setBusy(true)
    notify('')
    try {
      await fn()
      setSlots(await get('/privacy/vault'))
    } catch {notify('Unable to finish. Check approval, the latest backup version and your file.')}
    finally{setBusy(false)}
  }
  async function upload(file,slot){
    if(!file||file.size>600000)throw Error()
    const {data,iv,salt}=JSON.parse(await file.text())
    if(![data,iv,salt].every(x=>typeof x==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(x)))throw Error()
    if(!window.confirm('Save this encrypted progress file and replace any previous backup in this slot?'))return
    await put('/privacy/vault/'+slot.slot,{revision:slot.revision,backup:{data,iv,salt}})
    notify('Encrypted backup saved.')
  }
  async function download(slot){
    const backup=await get('/privacy/vault/'+slot)
    const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=url
    link.download='picture-progress.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),5000)
  }
  return <section className="py-3 space-y-3">
    <button className="underline py-3" disabled={busy} onClick={()=>run(async()=>setApproval(await get('/privacy/vault/approval')))}>Check guardian backup access</button>
    {approval?.available&&<form className="space-y-2" onSubmit={event=>{
      event.preventDefault()
      const form=event.currentTarget
      const fields=new FormData(form)
      const code=String(fields.get('code')).trim()
      const slot=Number(fields.get('slot'))
      form.reset()
      run(()=>post('/privacy/vault/approval',{code,slot}))
    }}>
      <p>Use a one-time code from the guardian verification service. Approval covers encrypted progress backups only. Use this account reference with the service.</p>
      <code className="break-all">{approval.reference}</code>
      <label className="block">Backup slot <select name="slot" required>
        {Array.from({length:8},(_,i)=><option key={i} value={i} disabled={slots?.some(s=>s.slot===i)}>Slot {i+1}</option>)}
      </select></label>
      <label className="block">Approval code <input name="code" type="password" autoComplete="one-time-code" required minLength={16} maxLength={256}/></label>
      <button type="submit" disabled={busy||slots?.length===8}>Verify approval</button>
    </form>}
    {slots?.length===0&&<p>No active approvals. Picture words supports encrypted device backups without an online account.</p>}
    {slots?.length>0 && <p>Use the file downloaded from Picture words. You need the learner’s passphrase to restore it on another device. Changes do not sync automatically.</p>}
    {slots?.map(slot=><div key={slot.slot} className="space-y-2">
      <b>Slot {slot.slot+1} · expires {new Date(slot.expiresAt).toLocaleDateString()}</b>
      <label className="block">Save encrypted backup<input disabled={busy} className="block max-w-full py-3" type="file" accept=".json" onChange={e=>{
        const file=e.target.files?.[0]
        e.target.value=''
        if(file)run(()=>upload(file,slot))
      }}/></label>
      {slot.revision>0&&<button className="underline p-3" disabled={busy} onClick={()=>run(()=>download(slot.slot))}>Download</button>}
      <button className="underline p-3" disabled={busy} onClick={()=>{
        if(window.confirm('Permanently delete the backup and withdraw permission?'))run(()=>del('/privacy/vault/'+slot.slot))
      }}>Delete and withdraw</button>
    </div>)}
    <p role="status">{message}</p>
  </section>
}
