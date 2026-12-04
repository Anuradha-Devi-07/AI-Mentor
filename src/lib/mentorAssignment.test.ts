import { describe, expect, it } from 'vitest'
import { pickMentor, type MentorCandidate } from './mentorAssignment'
import type { ProjectDomain } from '../types/models'

const faculty = (id: string, specializations: ProjectDomain[], load: number, capacity = 15, createdAt = '2026-01-01', department = ''): MentorCandidate => ({ id, createdAt, specializations, capacity, load, department })

describe('pickMentor', () => {
  it('prefers the matching specialization, then the fewest students', () => {
    const list = [faculty('web-busy', ['web'], 8), faculty('ai', ['ai_ml'], 0), faculty('web-free', ['web', 'data'], 3)]
    expect(pickMentor(list, 'web')?.id).toBe('web-free')
    expect(pickMentor(list, 'ai_ml')?.id).toBe('ai')
  })

  it('gives a tie to the faculty member who signed up first', () => {
    expect(pickMentor([faculty('late', ['iot'], 2, 15, '2026-03-01'), faculty('early', ['iot'], 2, 15, '2026-02-01')], 'iot')?.id).toBe('early')
  })

  it('skips full mentors and falls back to anyone with room', () => {
    const list = [faculty('ai-full', ['ai_ml'], 5, 5), faculty('web', ['web'], 4), faculty('data', ['data'], 2)]
    expect(pickMentor(list, 'ai_ml')?.id).toBe('data')
    expect(pickMentor(list, 'mobile')?.id).toBe('data')
  })

  it('uses the least busy mentor when everyone is full, and null with no faculty', () => {
    expect(pickMentor([faculty('a', ['web'], 6, 5), faculty('b', ['ai_ml'], 5, 5)], 'web')?.id).toBe('b')
    expect(pickMentor([], 'web')).toBeNull()
  })

  it('shares 60 projects equally between two mentors of the same area', () => {
    const list = [faculty('a', ['web'], 0, 40), faculty('b', ['web'], 0, 40)]
    for (let i = 0; i < 60; i++) pickMentor(list, 'web')!.load += 1
    expect(list.map(item => item.load)).toEqual([30, 30])
  })

  it('prefers the same department, then the same area inside it', () => {
    const list = [
      faculty('mca-web', ['web'], 0, 15, '2026-01-01', 'Computer Applications'),
      faculty('cse-ai', ['ai_ml'], 6, 15, '2026-01-02', 'Computer Science and Engineering'),
      faculty('cse-web', ['web'], 9, 15, '2026-01-03', ' computer science and engineering '),
    ]
    const cse = 'COMPUTER SCIENCE AND ENGINEERING'
    expect(pickMentor(list, 'web', cse)?.id).toBe('cse-web')
    expect(pickMentor(list, 'iot', cse)?.id).toBe('cse-ai')
    expect(pickMentor(list, 'web', 'Computer Applications')?.id).toBe('mca-web')
  })

  it('skips department steps when the student has none, or nobody matches, or the department is full', () => {
    const list = [faculty('a', ['web'], 4, 15, '2026-01-01', 'Mechanical'), faculty('b', ['web'], 2, 15, '2026-01-02', 'Computer Applications'), faculty('full', ['web'], 3, 3, '2026-01-03', 'Electronics')]
    expect(pickMentor(list, 'web')?.id).toBe('b')
    expect(pickMentor(list, 'web', '   ')?.id).toBe('b')
    expect(pickMentor(list, 'web', 'Civil Engineering')?.id).toBe('b')
    expect(pickMentor(list, 'web', 'Electronics')?.id).toBe('b')
  })
})
