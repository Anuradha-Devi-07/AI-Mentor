import { useRef, useState, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Camera, Check, CircleAlert, CircleCheck, LoaderCircle, Monitor, Moon, Sun, Trash2, type LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from '../components/Avatar'
import { errorMessage } from '../components/ui'
import { preparePhoto, removeAvatar, saveAvatar, useAvatar } from '../lib/avatar'
import { BIO_MAX, ROLL_MAX, cleanPhone, getDetails, githubUrl, linkLabel, linkedinUrl, saveDetails, type PersonalDetails } from '../lib/personalDetails'
import { useThemePreference, type ThemePreference } from '../lib/theme'
import { ApiError, isDemoMode } from '../services/api'
import { auth } from '../services/auth'
import type { User } from '../types/models'
import { PasswordField, PasswordStrength, newPassword } from './Auth'

const THEMES: { value: ThemePreference; label: string; hint: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', hint: 'Bright background', icon: Sun },
  { value: 'dark', label: 'Dark', hint: 'Easier in low light', icon: Moon },
  { value: 'system', label: 'System', hint: 'Follows your device', icon: Monitor },
]

const passwordSchema = z.object({
  current: z.string().min(1, 'Enter your current password.'),
  password: newPassword,
  confirm: z.string().min(1, 'Please re-enter your new password.'),
}).refine(d => d.password === d.confirm, { path: ['confirm'], message: "Passwords don't match." })
  .refine(d => d.password !== d.current, { path: ['password'], message: 'Choose a password different from your current one.' })

export default function Settings() {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div className="settings-page">
      <div className="page-header"><div><h1>Settings</h1><p>Your photo, your details, how the app looks, and your account.</p></div></div>
      <PhotoCard userId={user.id} name={user.name} />
      <DetailsCard userId={user.id} />
      <AppearanceCard />
      <AccountCard user={user} />
      {isDemoMode && <PasswordCard userId={user.id} />}
    </div>
  )
}

function PhotoCard({ userId, name }: { userId: string; name: string }) {
  const photo = useAvatar(userId)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // so the same file can be chosen again
    if (!file) return
    setBusy(true)
    setMessage(null)
    try {
      saveAvatar(userId, await preparePhoto(file))
      setMessage({ text: 'Photo updated.' })
    } catch (error) {
      setMessage({ text: errorMessage(error), error: true })
    } finally {
      setBusy(false)
    }
  }
  const clear = () => { removeAvatar(userId); setMessage({ text: 'Photo removed.' }) }

  return (
    <section className="settings-card" aria-labelledby="settings-photo">
      <div className="settings-card-head"><div><h2 id="settings-photo">Profile photo</h2><p>Shown at the top of the app and on your profile.</p></div></div>
      <div className="photo-row">
        <Avatar className="settings-avatar" name={name} letters={2} />
        <div className="photo-actions">
          <div className="photo-buttons">
            <button type="button" className="button button-primary button-small" onClick={() => input.current?.click()} disabled={busy} aria-busy={busy}>
              {busy ? <><LoaderCircle size={15} className="spin" /> Saving…</> : <><Camera size={15} /> {photo ? 'Change photo' : 'Upload photo'}</>}
            </button>
            {photo && <button type="button" className="button button-ghost button-small" onClick={clear} disabled={busy}><Trash2 size={14} /> Remove</button>}
          </div>
          <p className="photo-hint" id="photo-hint">JPG, PNG or WebP, up to 5 MB. It is cropped to a square and saved on this device only.</p>
          <input ref={input} type="file" className="visually-hidden" accept="image/jpeg,image/png,image/webp" onChange={choose} aria-label="Choose a profile photo" aria-describedby="photo-hint" tabIndex={-1} />
        </div>
      </div>
      {message && <p className={message.error ? 'settings-message error' : 'settings-message'} role={message.error ? 'alert' : 'status'}>{message.error ? <CircleAlert size={15} /> : <CircleCheck size={15} />} {message.text}</p>}
    </section>
  )
}

function AppearanceCard() {
  const { preference, choose } = useThemePreference()
  return (
    <section className="settings-card" aria-labelledby="settings-theme">
      <div className="settings-card-head"><div><h2 id="settings-theme">Appearance</h2><p>Choose how Stratum looks on this device.</p></div></div>
      <div className="appearance-choices" role="radiogroup" aria-labelledby="settings-theme">
        {THEMES.map(({ value, label, hint, icon: Icon }) => (
          <label key={value} className={preference === value ? 'appearance-choice on' : 'appearance-choice'}>
            <input type="radio" name="theme" value={value} checked={preference === value} onChange={() => choose(value)} />
            <Icon size={18} aria-hidden="true" />
            <span><strong>{label}</strong><small>{hint}</small></span>
            {preference === value && <Check size={16} className="appearance-check" aria-hidden="true" />}
          </label>
        ))}
      </div>
    </section>
  )
}

function PasswordCard({ userId }: { userId: string }) {
  const [done, setDone] = useState(false)
  const { register, handleSubmit, watch, setError, reset, formState: { errors, isSubmitting } } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema), mode: 'onSubmit', reValidateMode: 'onChange', defaultValues: { current: '', password: '', confirm: '' },
  })
  const password = watch('password')
  const confirm = watch('confirm')
  const matches = confirm.length > 0 && confirm === password && !errors.confirm

  const submit = handleSubmit(async ({ current, password }) => {
    setDone(false)
    try {
      await auth.changePassword(userId, current, password)
      reset()
      setDone(true)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setError('current', { message: 'That is not your current password.' })
      else setError('root', { message: errorMessage(error) })
    }
  })

  return (
    <section className="settings-card" aria-labelledby="settings-password">
      <div className="settings-card-head"><div><h2 id="settings-password">Password</h2><p>Enter your current password, then choose a new one.</p></div></div>
      <form className="settings-form" onSubmit={submit} noValidate>
        {errors.root && <p className="form-error" role="alert"><CircleAlert size={15} /> {errors.root.message}</p>}
        <PasswordField label="Current password" error={errors.current?.message} input={register('current')} autoComplete="current-password" />
        <PasswordField label="New password" error={errors.password?.message} input={register('password')} autoComplete="new-password" describedBy="password-rules" />
        <PasswordStrength password={password} />
        <PasswordField label="Confirm new password" error={errors.confirm?.message} input={register('confirm')} autoComplete="new-password" success={matches ? 'Passwords match' : undefined} />
        <div className="settings-form-foot">
          <button className="button button-primary button-small" type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>{isSubmitting ? <><LoaderCircle size={15} className="spin" /> Updating…</> : 'Update password'}</button>
          {done && <p className="settings-message" role="status"><CircleCheck size={15} /> Password updated.</p>}
        </div>
      </form>
    </section>
  )
}

const optional = <T extends string | null>(check: (value: string) => T, message: string) => z.string().refine(value => check(value) !== null, message)
const detailsSchema = z.object({
  bio: z.string().trim().max(BIO_MAX, `Keep your bio under ${BIO_MAX} characters.`),
  rollNumber: z.string().trim().max(ROLL_MAX, `Keep this under ${ROLL_MAX} characters.`).regex(/^[\w\s./-]*$/, 'Use letters, numbers, spaces and - / . only.'),
  phone: optional(cleanPhone, 'Enter a phone number with 7 to 15 digits, like +91 98765 43210.'),
  github: optional(githubUrl, 'Enter your GitHub username or a github.com link.'),
  linkedin: optional(linkedinUrl, 'Enter your LinkedIn profile link, like linkedin.com/in/your-name.'),
})
type DetailsForm = z.infer<typeof detailsSchema>
const toForm = (details: PersonalDetails): DetailsForm => ({ bio: details.bio ?? '', rollNumber: details.rollNumber ?? '', phone: details.phone ?? '', github: details.github ? linkLabel(details.github) : '', linkedin: details.linkedin ? linkLabel(details.linkedin) : '' })

/** Optional details about the student. Kept in this browser only. */
function DetailsCard({ userId }: { userId: string }) {
  const [done, setDone] = useState(false)
  const { register, handleSubmit, watch, reset, formState: { errors, isDirty } } = useForm<DetailsForm>({
    resolver: zodResolver(detailsSchema), mode: 'onSubmit', reValidateMode: 'onChange', defaultValues: toForm(getDetails(userId)),
  })
  const bioLength = watch('bio').length

  const submit = handleSubmit(values => {
    saveDetails(userId, { bio: values.bio, rollNumber: values.rollNumber, phone: cleanPhone(values.phone) ?? '', github: githubUrl(values.github) ?? '', linkedin: linkedinUrl(values.linkedin) ?? '' })
    // Show what was saved: a username becomes a full link, extra spaces go.
    reset(toForm(getDetails(userId)))
    setDone(true)
  })
  const field = (name: keyof DetailsForm) => ({ ...register(name, { onChange: () => setDone(false) }), id: `details-${name}`, 'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? `details-${name}-error` : undefined })
  const problem = (name: keyof DetailsForm) => errors[name] && <span className="field-error" id={`details-${name}-error`}><CircleAlert size={13} /> {errors[name]?.message}</span>

  return (
    <section className="settings-card" aria-labelledby="settings-details">
      <div className="settings-card-head"><div><h2 id="settings-details">Personal details</h2><p>All optional. What you add is shown on your profile.</p></div></div>
      <form className="details-form" onSubmit={submit} noValidate>
        <div className="settings-field wide">
          <label htmlFor="details-bio">Bio <span className={bioLength > BIO_MAX ? 'field-count over' : 'field-count'}>{bioLength} / {BIO_MAX}</span></label>
          <textarea rows={3} placeholder="A line or two about you and what you like to build." {...field('bio')} />
          {problem('bio')}
        </div>
        <div className="settings-field">
          <label htmlFor="details-rollNumber">Roll / register number</label>
          <input type="text" placeholder="e.g. 21MCA045" autoComplete="off" {...field('rollNumber')} />
          {problem('rollNumber')}
        </div>
        <div className="settings-field">
          <label htmlFor="details-phone">Phone number</label>
          <input type="tel" inputMode="tel" placeholder="e.g. +91 98765 43210" autoComplete="tel" {...field('phone')} />
          {problem('phone')}
        </div>
        <div className="settings-field">
          <label htmlFor="details-github">GitHub</label>
          <input type="text" placeholder="Username or github.com link" autoComplete="off" autoCapitalize="none" spellCheck={false} {...field('github')} />
          {problem('github')}
        </div>
        <div className="settings-field">
          <label htmlFor="details-linkedin">LinkedIn</label>
          <input type="text" inputMode="url" placeholder="linkedin.com/in/your-name" autoComplete="off" autoCapitalize="none" spellCheck={false} {...field('linkedin')} />
          {problem('linkedin')}
        </div>
        <div className="settings-form-foot wide">
          <button className="button button-primary button-small" type="submit" disabled={!isDirty}>Save details</button>
          {done ? <p className="settings-message" role="status"><CircleCheck size={15} /> Details saved.</p> : <p className="photo-hint">Saved on this device only.</p>}
        </div>
      </form>
    </section>
  )
}

/** The details the student signed up with. Shown only; they cannot be changed after sign-up. */
function AccountCard({ user }: { user: User }) {
  return (
    <section className="settings-card" aria-labelledby="settings-account">
      <div className="settings-card-head"><div><h2 id="settings-account">Account</h2><p>The details you signed up with.</p></div></div>
      <dl className="settings-facts">
        <div><dt>Name</dt><dd>{user.name}</dd></div>
        <div><dt>Email</dt><dd>{user.email}</dd></div>
        <div><dt>Member since</dt><dd>{new Date(user.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
      </dl>
    </section>
  )
}
