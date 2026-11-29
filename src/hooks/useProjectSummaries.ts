import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../components/ui'
import { api } from '../services/api'
import type { MilestoneProgress, MilestoneStatus, PipelineRun, ProjectIdea, RunStatus } from '../types/models'

/** How much of a milestone each status counts for; the same weights the milestone tracker uses. */
export const MILESTONE_WEIGHT: Record<MilestoneStatus, number> = { planned: 0, 'in-progress': 25, 'half-done': 50, done: 100 }

/** A project with everything the dashboard, project list and mentor need to describe where it stands. */
export interface ProjectSummary extends ProjectIdea {
  run: PipelineRun | null
  runStatus?: RunStatus
  /** Share of analysis agents that have finished, 0–100. */
  analysisProgress: number
  feasibilityScore?: number
  verdict?: string
  milestonesTotal: number
  milestonesDone: number
  /** Weighted milestone completion, 0–100. */
  milestonePercent: number
  /** Every milestone in week order with its saved status. */
  milestones: { week: number; title: string; status: MilestoneStatus }[]
  /** The first milestone that is not complete yet. */
  nextMilestone?: { week: number; title: string; status: MilestoneStatus }
}

export function summarizeProject(project: ProjectIdea, run: PipelineRun | null, progress: MilestoneProgress[]): ProjectSummary {
  const finished = run?.steps.filter(step => step.status === 'completed').length ?? 0
  const saved = new Map(progress.map(item => [item.week, item.status]))
  const milestones = (run?.results?.plan.milestones ?? []).map(item => ({ week: item.week, title: item.title, status: saved.get(item.week) ?? item.status as MilestoneStatus }))
  return {
    ...project,
    run,
    runStatus: run?.status,
    analysisProgress: run?.status === 'completed' ? 100 : Math.round(finished / (run?.steps.length || 1) * 100),
    feasibilityScore: run?.results?.feasibility.score,
    verdict: run?.results?.feasibility.verdict,
    milestones,
    milestonesTotal: milestones.length,
    milestonesDone: milestones.filter(item => item.status === 'done').length,
    milestonePercent: milestones.length ? Math.round(milestones.reduce((sum, item) => sum + MILESTONE_WEIGHT[item.status], 0) / milestones.length) : 0,
    nextMilestone: milestones.find(item => item.status !== 'done'),
  }
}

export async function loadProjectSummaries(): Promise<ProjectSummary[]> {
  const list = await api.listProjects()
  return Promise.all(list.map(async project => {
    const run = project.latestRunId ? await api.getPipelineRun(project.latestRunId).catch(() => null) : null
    const progress = run?.results ? await api.getMilestoneProgress(project.id).catch(() => []) : []
    return summarizeProject(project, run, progress)
  }))
}

/** Loads the signed-in student's projects with their analysis and milestone status. `projects` is null while loading. */
export function useProjectSummaries() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    let cancelled = false
    loadProjectSummaries()
      .then(list => { if (!cancelled) { setProjects(list); setError(null) } })
      .catch(e => { if (!cancelled) { setProjects([]); setError(errorMessage(e)) } })
    return () => { cancelled = true }
  }, [])

  useEffect(() => reload(), [reload])

  return { projects, setProjects, error, reload }
}
