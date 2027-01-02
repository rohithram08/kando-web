import { useStudyDestination } from './studyDestination'
import React from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import './account.css'

export function AccountLayout({ title, subtitle, children, register = false }: {
  title: string; subtitle: string; children: React.ReactNode; register?: boolean
}) {
  const { suffix } = useStudyDestination()
  return <main className="k-account bg-background text-foreground">
    <header>
      <Link className="k-wordmark" to="/"><span lang="ja">感</span>Kando Japanese</Link>
      <Link className="k-switch" to={(register ? '/login' : '/register')+suffix}>{register ? 'Sign in' : 'Create account'}</Link>
    </header>
    <div className="k-panel">
      <svg viewBox="0 0 340 86" width="340" className="k-peaks" aria-hidden="true">
        <circle cx="218" cy="36" r="31" fill="#f97062"/>
        <path d="M6 79 Q46 58 89 64 L119 44 170 69 221 57 247 62 278 49 335 79Z" fill="#a2caca"/>
        <path d="M56 80 Q108 69 149 24 H172 Q208 64 274 80" fill="#476585"/>
        <path d="M119 51 149 24H172L201 50 175 40 169 49 156 37 145 46 142 40Z" fill="#fcfaf4"/>
        <path d="M7 80 Q62 69 116 77T230 73T333 80Z" fill="#478d87"/>
        <path d="M63 32q7-2 11 3 2-6 10-7m9-12q5 0 7 3 2-4 7-4" fill="none" stroke="#688095" strokeWidth="2" strokeLinecap="round"/>
      </svg>
      <h1>{title}</h1>
      <p className="k-sub text-muted-foreground">{subtitle}</p>
      {children}
      <footer><Link to="/get-started#device">Device sign-in</Link><span aria-hidden="true">·</span><Link to="/privacy">Privacy</Link></footer>
    </div>
  </main>
}

export function PasswordField({value,onChange,error,create=false}:{
  value:string; onChange:(value:string)=>void; error?:string; create?:boolean
}) {
  const [show,setShow]=React.useState(false)
  return <div>
    <label htmlFor="account-password">Password</label>
    <div className="relative">
      <input id="account-password" type={show?'text':'password'} placeholder={create?'At least 10 characters':'••••••••'}
        value={value} onChange={e=>onChange(e.target.value)} autoComplete={create?'new-password':'current-password'}
        aria-invalid={!!error} aria-describedby={error?'pw-error':undefined} required maxLength={128}/>
      <button type="button" className="k-reveal" onClick={()=>setShow(!show)} aria-label={show?'Hide password':'Show password'}>
        {show?<EyeOff size={19}/>:<Eye size={19}/>}
      </button>
    </div>
    {error && <p id="pw-error" role="alert">{error}</p>}
  </div>
}
