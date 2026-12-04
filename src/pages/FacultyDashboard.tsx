import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Activity, AlertTriangle, FolderKanban, Info, Pencil, Search, UserCheck, Users, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { SpecializationChips } from '../components/SpecializationChips'
import { DEFAULT_CAPACITY, specializationLabel } from '../lib/mentorAssignment'
import { BRANCH_SUGGESTIONS } from '../lib/skills'
import { PageLoading, errorMessage } from '../components/ui'
import { api, isDemoMode } from '../services/api'
import { HEALTH_LABEL, projectHealth, type HealthStatus, type ProjectHealth } from '../lib/health'
import { filterFacultyRows, filterOptions, hasFilters, type FacultyFilters, type StatusFilter } from '../lib/facultyFilters'
import type { FacultyMember, FacultyProjectView, ProjectDomain } from '../types/models'

type Row = FacultyProjectView & { health: ProjectHealth }
type Filter = StatusFilter

const ORDER: Record<HealthStatus, number> = { 'at-risk': 0, 'needs-attention': 1, 'on-track': 2 }
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'at-risk', label: 'At risk' },
  { id: 'needs-attention', label: 'Needs attention' },
  { id: 'on-track', label: 'On track' },
]

export const domainLabel = (view: FacultyProjectView) => view.project.customDomain || ({ ai_ml: 'AI / ML', web: 'Web', mobile: 'Mobile', iot: 'IoT', data: 'Data', other: 'Other' } as const)[view.project.domain]

export function HealthBadge({ health }: { health: ProjectHealth }) {
  return <span className={`health-badge health-${health.status}`} title={health.reasons.join(' · ') || 'Progress matches the plan'}>
    <i aria-hidden="true" />{HEALTH_LABEL[health.status]} <b>{health.score}</b>
  </span>
}

export function lastUpdateText(health: ProjectHealth) {
  const days = health.daysSinceActivity
  return days === null ? 'No updates yet' : days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`
}

/** Module 8: every student's project at a glance, worst health first. Faculty can look but not change anything. */
export default function FacultyDashboard() {
  const { user } = useAuth()
  const [views, setViews] = useState<FacultyProjectView[] | null>(null)
  const [me, setMe] = useState<FacultyMember | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Filters live in the URL, so coming back from a project keeps them.
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const filters: FacultyFilters = {
    query: params.get('q') ?? '',
    course: params.get('course') ?? '',
    year: params.get('year') ?? '',
    status: FILTERS.some(item => item.id === statusParam) ? statusParam as Filter : 'all',
  }
  // "My students" (default) or every project.
  const scope = params.get('view') === 'all' ? 'all' : 'mine'
  const setFilterValue = (key: 'q' | 'course' | 'year' | 'status' | 'view', value: string) => setParams(current => {
    const next = new URLSearchParams(current)
    if (value && value !== 'all') next.set(key, value)
    else next.delete(key)
    return next
  }, { replace: true })

  useEffect(() => {
    let cancelled = false
    // The profile loads first: it can assign waiting projects, and the list should show that.
    api.getFacultyMe().then(profile => { if (!cancelled) setMe(profile) }).catch(() => undefined)
      .then(() => api.listFacultyProjects())
      .then(list => { if (!cancelled && list) setViews(list) })
      .catch(e => { if (!cancelled) { setViews([]); setError(errorMessage(e)) } })
    return () => { cancelled = true }
  }, [])

  const allRows = useMemo<Row[]>(() => (views ?? [])
    .map(view => ({ ...view, health: projectHealth({ project: view.project, run: view.run, progress: view.progress, lastMessageAt: view.lastMessageAt }) }))
    .sort((a, b) => ORDER[a.health.status] - ORDER[b.health.status] || a.health.score - b.health.score), [views])

  if (views === null) return <PageLoading message="Loading student projects…" />

  const mine = allRows.filter(row => row.mentor?.id === user?.id)
  const rows = scope === 'mine' ? mine : allRows
  const unassigned = allRows.filter(row => !row.mentor).length
  // After the profile changes, reload so new assignments show.
  const profileSaved = (profile: FacultyMember) => { setMe(profile); api.listFacultyProjects().then(setViews).catch(e => setError(errorMessage(e))) }

  const students = new Set(rows.map(row => row.student.id)).size
  const counts = Object.fromEntries(FILTERS.map(item => [item.id, item.id === 'all' ? rows.length : rows.filter(row => row.health.status === item.id).length])) as Record<Filter, number>
  // The chips count projects that match the search, course and year, so the numbers match the table.
  const matching = filterFacultyRows(rows, filters, true)
  const chipCounts = Object.fromEntries(FILTERS.map(item => [item.id, item.id === 'all' ? matching.length : matching.filter(row => row.health.status === item.id).length])) as Record<Filter, number>
  const options = filterOptions(rows)
  const filtered = hasFilters(filters)
  const planned = rows.filter(row => row.health.summary.milestonesTotal > 0)
  const averageProgress = planned.length ? Math.round(planned.reduce((sum, row) => sum + row.health.summary.milestonePercent, 0) / planned.length) : 0
  const shown = filterFacultyRows(rows, filters)

  return (
    <>
      <header className="page-header">
        <div><h1>Student projects</h1><p>Health, progress and mentor summaries for every student project. You can send feedback, but you cannot change student work.</p></div>
      </header>

      {error && <p className="form-error" role="alert">{error}</p>}
      {me && <MentorProfileBar me={me} count={mine.length} onSaved={profileSaved} />}

      <div className="scope-tabs" role="tablist" aria-label="Which projects">
        <button type="button" role="tab" aria-selected={scope === 'mine'} className={scope === 'mine' ? 'active' : ''} onClick={() => setFilterValue('view', '')}><UserCheck size={15} /> My students <b>{mine.length}</b></button>
        <button type="button" role="tab" aria-selected={scope === 'all'} className={scope === 'all' ? 'active' : ''} onClick={() => setFilterValue('view', 'all')}><Users size={15} /> All projects <b>{allRows.length}</b></button>
        {unassigned > 0 && <span className="scope-note">{unassigned} without a mentor</span>}
      </div>
      {isDemoMode && <p className="auth-note faculty-note"><Info size={14} /> Demo mode: you see the students who signed up in this browser.</p>}

      <ul className="kpi-row kpi-4" aria-label="Overview">
        <li><span className="kpi-label">Students <Users size={16} /></span><strong>{students}</strong><span className="kpi-help">with at least one project</span></li>
        <li><span className="kpi-label">Projects <FolderKanban size={16} /></span><strong>{rows.length}</strong><span className="kpi-help">{planned.length} with a plan</span></li>
        <li><span className="kpi-label">At risk <AlertTriangle size={16} /></span><strong>{counts['at-risk']}</strong><span className="kpi-help">{counts['needs-attention']} more need attention</span></li>
        <li><span className="kpi-label">Average progress <Activity size={16} /></span><strong>{averageProgress}<small>%</small></strong><span className="kpi-help">of planned milestones</span></li>
      </ul>

      <section className="panel" aria-labelledby="faculty-projects">
        <div className="panel-head">
          <h2 id="faculty-projects">Projects</h2>
          <div className="filter-chips" role="group" aria-label="Filter by health">
            {FILTERS.map(item => <button key={item.id} type="button" className={filters.status === item.id ? 'active' : ''} aria-pressed={filters.status === item.id} onClick={() => setFilterValue('status', item.id)}>{item.label} <b>{chipCounts[item.id]}</b></button>)}
          </div>
        </div>
        {rows.length > 0 && <div className="faculty-toolbar" role="search">
          <label className="faculty-search">
            <Search size={16} aria-hidden="true" />
            <span className="visually-hidden">Search projects</span>
            <input type="search" value={filters.query} onChange={event => setFilterValue('q', event.target.value)} placeholder="Search name, roll number, email or project" />
          </label>
          <label>
            <span className="visually-hidden">Course</span>
            <select value={filters.course} onChange={event => setFilterValue('course', event.target.value)}>
              <option value="">All courses</option>
              {options.courses.map(course => <option key={course} value={course}>{course}</option>)}
            </select>
          </label>
          <label>
            <span className="visually-hidden">Year</span>
            <select value={filters.year} onChange={event => setFilterValue('year', event.target.value)}>
              <option value="">All years</option>
              {options.years.map(year => <option key={year} value={year}>{year}</option>)}
            </select>
          </label>
          {filtered && <button type="button" className="link-button" onClick={() => setParams(scope === 'all' ? { view: 'all' } : {}, { replace: true })}><X size={14} /> Clear filters</button>}
          {filtered && <span className="faculty-count" role="status">Showing {shown.length} of {rows.length} projects</span>}
        </div>}
        {!rows.length
          ? <p className="panel-empty">{scope === 'mine' && allRows.length ? 'No students are assigned to you yet. New projects in your areas come to you first. See every project under All projects.' : 'No student projects yet. They appear here as soon as a student shares an idea.'}</p>
          : !shown.length
            ? <p className="panel-empty">No projects match these filters.</p>
            : <div className="table-scroll"><table className="data-table faculty-table">
              <thead><tr><th>Project</th><th>Student</th><th>Week</th><th>Progress</th><th>Health</th><th>Last update</th>{scope === 'all' && <th>Mentor</th>}</tr></thead>
              <tbody>{shown.map(row => {
                const { summary } = row.health
                return <tr key={row.project.id}>
                  <td><Link to={`/faculty/projects/${row.project.id}`}>{row.project.title}</Link><span>{domainLabel(row)} · {row.project.durationWeeks} weeks</span></td>
                  <td><strong className="cell-strong">{row.student.name}</strong><span className="cell-sub">{row.student.rollNumber ? `${row.student.rollNumber} · ` : ''}{row.student.course ?? row.student.email}</span></td>
                  <td>{row.health.currentWeek} / {row.project.durationWeeks}</td>
                  <td><span className="table-progress"><span className="mini-progress" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.milestonePercent}><span style={{ width: `${summary.milestonePercent}%` }} /></span><b>{summary.milestonesTotal ? `${summary.milestonesDone}/${summary.milestonesTotal}` : '—'}</b></span></td>
                  <td><HealthBadge health={row.health} /></td>
                  <td>{lastUpdateText(row.health)}</td>
                  {scope === 'all' && <td className="mentor-cell">{row.mentor ? (row.mentor.id === user?.id ? 'You' : row.mentor.name) : <span className="muted">Not assigned</span>}</td>}
                </tr>
              })}</tbody>
            </table></div>}
      </section>
    </>
  )
}

/** Your department (locked once set), areas and student limit, with a small form to change the areas and limit. Asks for them when they are not set. */
function MentorProfileBar({ me, count, onSaved }: { me: FacultyMember; count: number; onSaved: (profile: FacultyMember) => void }) {
  const needsAreas = me.specializations.length === 0 || !me.department
  const [editing, setEditing] = useState(needsAreas)
  const [department, setDepartment] = useState(me.department ?? '')
  const [areas, setAreas] = useState<ProjectDomain[]>(me.specializations)
  const [capacity, setCapacity] = useState(String(me.capacity || DEFAULT_CAPACITY))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      const saved = await api.updateFacultyMe({ specializations: areas, capacity: Number(capacity), department: me.department || department })
      setEditing(false)
      onSaved(saved)
    } catch (e) { setError(errorMessage(e)) } finally { setSaving(false) }
  }

  if (!editing) return (
    <p className="mentor-profile">
      <span><b>Department:</b> {me.department}</span>
      <span><b>Your areas:</b> {me.specializations.map(specializationLabel).join(', ')}</span>
      <span><b>{count}</b> of {me.capacity} students</span>
      <button type="button" className="link-button" onClick={() => { setAreas(me.specializations); setCapacity(String(me.capacity)); setDepartment(me.department ?? ''); setEditing(true) }}><Pencil size={13} /> Change</button>
    </p>
  )
  return (
    <section className="panel mentor-profile-form" aria-labelledby="mentor-areas">
      <h2 id="mentor-areas">{needsAreas ? 'Set your department and areas' : 'Your department, areas and student limit'}</h2>
      <p className="field-hint">New student projects come to you first when the student is in your department, then when the area matches. Students are shared out so each faculty member has about the same number.</p>
      {me.department
        ? <p className="field-hint department-locked"><b>Department:</b> {me.department}. It is set at sign-up and cannot be changed.</p>
        : <label className="capacity-field department-field">Your department
          <input type="text" list="department-suggestions" maxLength={80} placeholder="e.g. Computer Science and Engineering" value={department} onChange={event => setDepartment(event.target.value)} />
          <datalist id="department-suggestions">{BRANCH_SUGGESTIONS.map(name => <option key={name} value={name} />)}</datalist>
        </label>}
      <SpecializationChips value={areas} onChange={setAreas} />
      <label className="capacity-field">Most students you can mentor
        <input type="number" min={1} max={60} inputMode="numeric" value={capacity} onChange={event => setCapacity(event.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="mentor-profile-actions">
        <button type="button" className="button button-primary button-small" onClick={save} disabled={saving || !areas.length || (!me.department && department.trim().length < 2)}>{saving ? 'Saving…' : 'Save'}</button>
        {!needsAreas && <button type="button" className="button button-ghost button-small" onClick={() => setEditing(false)}>Cancel</button>}
      </div>
    </section>
  )
}
