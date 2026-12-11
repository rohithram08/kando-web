import React, { useState } from 'react'
import { Mail, Send, CheckCircle2, Copy, MessageSquare } from 'lucide-react'
import toast from 'react-hot-toast'
import PublicPageShell from '../components/common/PublicPageShell'
import SEO from '../components/common/SEO'

const SUPPORT_EMAIL = import.meta.env?.VITE_CONTACT_EMAIL || ''

export default function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [topic, setTopic] = useState('Study Support')
  const [message, setMessage] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error('Please fill in your name, email, and message.')
      return
    }

    if (SUPPORT_EMAIL) {
      const subject = encodeURIComponent(`[Kando Japanese · ${topic}] Message from ${name.trim()}`)
      const body = encodeURIComponent(`From: ${name.trim()} (${email.trim()})\nTopic: ${topic}\n\n${message.trim()}`)
      window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`
    }

    setSubmitted(true)
    toast.success('Thanks! Your message is ready.')
  }

  const handleCopyEmail = () => {
    if (!SUPPORT_EMAIL) return
    navigator.clipboard?.writeText(SUPPORT_EMAIL)
    toast.success(`Copied ${SUPPORT_EMAIL}`)
  }

  return (
    <PublicPageShell activePath="/contact">
      <SEO
        title="Contact Us"
        description="Contact Kando Japanese (kandojapanese.cyou) for support, curriculum feedback, or account requests."
        path="/contact"
      />

      <div className="space-y-8">
        <header className="space-y-2 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Get in Touch</p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">Contact Us</h1>
          <p className="text-sm text-muted-foreground">
            Questions about JLPT lessons, bug reports, account assistance, or advertising inquiries on{' '}
            <strong className="text-foreground">kandojapanese.cyou</strong>? Send us a note below.
          </p>
        </header>

        <div className="grid md:grid-cols-3 gap-6 items-start">
          <div className="md:col-span-2 rounded-3xl border border-border bg-card p-6 shadow-xs">
            {submitted ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-foreground">Thank you for reaching out!</h2>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                  Your inquiry for <strong className="text-foreground">{topic}</strong> has been prepared.
                  {SUPPORT_EMAIL
                    ? ` If your email app did not open automatically, please write directly to ${SUPPORT_EMAIL}.`
                    : ' We appreciate your feedback on Kando Japanese.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false)
                    setMessage('')
                  }}
                  className="px-4 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-bold cursor-pointer"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-bold text-foreground mb-1">
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Rohith Ram"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-bold text-foreground mb-1">
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-topic" className="block text-xs font-bold text-foreground mb-1">
                    Topic
                  </label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="Study Support">Study &amp; JLPT Support</option>
                    <option value="Bug Report">Bug Report</option>
                    <option value="Content Feedback">Curriculum / Translation Feedback</option>
                    <option value="Privacy & Data Request">Privacy / Account Deletion Request</option>
                    <option value="Partnerships">Partnerships &amp; Advertising</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-bold text-foreground mb-1">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help with your Japanese studies?"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Send Message</span>
                </button>
              </form>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Mail className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Direct Contact</span>
              </div>
              {SUPPORT_EMAIL ? (
                <div className="space-y-2">
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="block text-xs font-mono text-primary break-all hover:underline"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-background hover:bg-muted text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Copy Address</span>
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Maintained by <strong className="text-foreground">Rohith Ram H</strong> for{' '}
                  <span className="font-mono">kandojapanese.cyou</span>. Use the message form or project repository
                  to reach support.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <MessageSquare className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Publisher Information</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Platform: Kando Japanese (感動)
                <br />
                Domain: https://kandojapanese.cyou
                <br />
                Creator: Rohith Ram H
              </p>
            </div>
          </aside>
        </div>
      </div>
    </PublicPageShell>
  )
}
