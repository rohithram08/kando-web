import { useStudyDestination } from './studyDestination'
import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AccountLayout, PasswordField } from './AccountLayout'
import { useAuthStore } from '../../store/authStore'
import SEO from '../common/SEO'

const LANGUAGES = [
  { code: 'en',    label: 'English',    nativeLabel: 'English',          flag: '🇺🇸' },
  { code: 'es',    label: 'Spanish',    nativeLabel: 'Español',          flag: '🇪🇸' },
  { code: 'fr',    label: 'French',     nativeLabel: 'Français',         flag: '🇫🇷' },
  { code: 'de',    label: 'German',     nativeLabel: 'Deutsch',          flag: '🇩🇪' },
  { code: 'ta',    label: 'Tamil',      nativeLabel: 'தமிழ்',            flag: '🇮🇳' },
  { code: 'hi',    label: 'Hindi',      nativeLabel: 'हिंदी',            flag: '🇮🇳' },
  { code: 'pt',    label: 'Portuguese', nativeLabel: 'Português',        flag: '🇧🇷' },
  { code: 'ko',    label: 'Korean',     nativeLabel: '한국어',           flag: '🇰🇷' },
  { code: 'zh-CN', label: 'Chinese',    nativeLabel: '简体中文',         flag: '🇨🇳' },
  { code: 'id',    label: 'Indonesian', nativeLabel: 'Bahasa Indonesia', flag: '🇮🇩' },
  { code: 'vi',    label: 'Vietnamese', nativeLabel: 'Tiếng Việt',       flag: '🇻🇳' },
  { code: 'ru',    label: 'Russian',    nativeLabel: 'Русский',          flag: '🇷🇺' },
  { code: 'ar',    label: 'Arabic',     nativeLabel: 'العربية',          flag: '🇸🇦' },
]


export default function RegisterPage() {
  const [form,setForm] = useState({username:'',email:'',password:'',nativeLanguage:'en',learnerType:'private',accountOwner:''})
  const [loading,setLoading] = useState(false)
  const [error,setError] = useState('')
  const {signUp, signInWithGoogle} = useAuthStore()
  const { destination, suffix } = useStudyDestination()
  const navigate = useNavigate()
  const google = new URLSearchParams(useLocation().search).get('method')==='google'
  const update = (name,value) => {
    setError('')
    setForm(prev=>({...prev,[name]:value}))
  }
  const submit = async e => {
    e.preventDefault()
    if (loading || !form.accountOwner) return
    if (!google && form.username.trim().length < 2) return setError('Choose a nickname with at least two characters.')
    if (!google && form.password.length < 10) return setError('Use at least 10 characters for your password.')
    if (!google && !/^[a-zA-Z0-9_\-\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF ]{2,40}$/.test(form.username.trim())) return setError('Use 2–40 letters in English or Japanese, numbers, spaces, underscores or hyphens.')
    setLoading(true)
    try {
      if (google) return signInWithGoogle(true)
      await signUp({...form,username:form.username.trim(),email:form.email.trim()})
      navigate(destination,{replace:true})
    } catch(err) {
      setError(err?.message || 'Could not create your account. Please try again.')
      setLoading(false)
    }
  }
  return <AccountLayout register title="Create your account"
    subtitle={google?'Finish setting up a private account with Google.':'Save your lessons and pick up where you left off.'}>
    <SEO title="Create a Kando Japanese account" description="Start learning Japanese at your level." path="/register"/>
    <Link to="/get-started#device" className="k-secondary mb-4">Create a learner profile without email</Link>
    <form onSubmit={submit}>
      {!google && <>
        <div><label htmlFor="nickname">Nickname</label>
          <input id="nickname" placeholder="Choose a study name" autoComplete="nickname" required minLength={2} maxLength={40}
            value={form.username} onChange={e=>update('username',e.target.value)}/></div>
        <div><label htmlFor="signup-email">Email</label>
          <input id="signup-email" type="email" placeholder="your@email.com" autoComplete="username" required
            value={form.email} onChange={e=>update('email',e.target.value)}/></div>
        <PasswordField create value={form.password} onChange={value=>update('password',value)}/>
        <details>
          <summary className="cursor-pointer py-2 underline underline-offset-4">Study preferences · {LANGUAGES.find(l=>l.code===form.nativeLanguage)?.label}</summary>
          <label className="mt-3" htmlFor="language">Explanation language</label>
          <select id="language" value={form.nativeLanguage} onChange={e=>update('nativeLanguage',e.target.value)}>
            {LANGUAGES.map(l=><option key={l.code} value={l.code}>{l.nativeLabel}</option>)}
          </select>
          <label className="mt-3" htmlFor="mode">Learning mode</label>
          <select id="mode" value={form.learnerType} onChange={e=>update('learnerType',e.target.value)}>
            <option value="private">Private study</option>
            {form.accountOwner==='adult' && <option value="adult">Include AI and social features</option>}
          </select>
        </details>
      </>}
      <div>
        <label htmlFor="confirmation">Who manages this online account?</label>
        <select id="confirmation" required value={form.accountOwner} onChange={e=>{
          setForm(prev=>({...prev,accountOwner:e.target.value,learnerType:'private'}))
          setError('')
        }}>
          <option value="">Choose an account owner</option>
          <option value="adult">I manage my own account as an adult</option>
          <option value="guardian">I’m a parent or guardian</option>
        </select>
        <p className="text-sm text-muted-foreground mt-2">Use your own email. Keep a child’s details private.</p>
      </div>
      {error && <p role="alert">{error}</p>}
      <button disabled={loading} className="k-primary">{loading?'Connecting…':google?'Continue with Google':'Create account'}</button>
    </form>
    <Link className="k-secondary mt-4" to={google?'/register'+suffix:'/register?method=google'+suffix.replace('?','&')}>{google?'Use email instead':'Sign up with Google'}</Link>
  </AccountLayout>
}
