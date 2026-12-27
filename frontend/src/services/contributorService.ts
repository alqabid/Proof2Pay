import { MOCK_CONTRIBUTORS } from '@/data/mockData'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type { ContributorProfile, PortfolioItem, ResumeParseResult } from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const KNOWN_SKILLS = [
  'React',
  'TypeScript',
  'JavaScript',
  'Python',
  'FastAPI',
  'Django',
  'Node.js',
  'HTML',
  'CSS',
  'Tailwind CSS',
  'SQL',
  'PostgreSQL',
  'MongoDB',
  'REST APIs',
  'Mobile Money Integration',
  'Paystack',
  'UI/UX Design',
  'Figma',
  'Graphic Design',
  'Canva',
  'Adobe Photoshop',
  'Adobe Illustrator',
  'Brand Identity',
  'Logo Design',
  'Packaging Design',
  'Social Media Management',
  'Digital Marketing',
  'Content Strategy',
  'Copywriting',
  'SEO',
  'Product Photography',
  'Video Editing',
  'Data Analysis',
  'Excel',
  'Bookkeeping',
]

function parseResumeLocally(rawText: string, filename: string): ResumeParseResult {
  const normalized = rawText.replace(/\r\n?/g, '\n').trim()
  const lines = normalized
    .split('\n')
    .map((l) => l.replace(/^[•\-*\t ]+/, '').trim())
    .filter(Boolean)
  const lower = normalized.toLowerCase()

  const backgroundType: ResumeParseResult['backgroundType'] =
    /self-taught|self taught|taught myself|personal project/i.test(lower)
      ? 'self_taught'
      : /university|bsc|b\.sc|b\.a|hnd|graduate|graduated|student|knust|legon|ucc/i.test(lower)
        ? 'recent_graduate'
        : 'freelancer'

  const skills = KNOWN_SKILLS.filter((skill) =>
    new RegExp(`(?<!\\w)${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').toLowerCase()}(?!\\w)`, 'i').test(lower)
  )

  const qualifications = lines
    .filter((ln) =>
      /(university|college|bsc|b\.sc|b\.a|hnd|diploma|certificate|alx|coursera|freecodecamp|bootcamp|course|self-taught)/i.test(ln) &&
      ln.length > 6 &&
      ln.length < 160
    )
    .slice(0, 5)

  const portfolioItems: PortfolioItem[] = []
  let inProjects = false
  lines.forEach((ln, idx) => {
    if (/(personal project|projects|portfolio|builds|work samples)/i.test(ln) && ln.length < 40) {
      inProjects = true
      return
    }
    if (inProjects && /(education|skills|experience|certification|reference)/i.test(ln) && ln.length < 35) {
      inProjects = false
      return
    }
    const looksLikeProject = inProjects || /(built |created |designed |developed |app |website |prototype )/i.test(ln)
    if (looksLikeProject && ln.length > 12 && ln.length < 240 && portfolioItems.length < 4) {
      const sep = ln.includes(':') ? ':' : ln.includes(' - ') ? ' - ' : ''
      const [titlePart, ...rest] = sep ? ln.split(sep) : [ln, '']
      const descPart = rest.join(sep).trim()
      portfolioItems.push({
        id: `port-ai-${idx}`,
        title: titlePart.slice(0, 80).trim(),
        description: descPart || ln,
        skillsUsed: skills.slice(0, 4),
        category: 'Personal Build',
      })
    }
  })

  const topSkills = skills.slice(0, 3).join(', ') || 'Digital & Creative Services'
  const roleLabel =
    backgroundType === 'self_taught'
      ? 'Self-Taught Builder'
      : backgroundType === 'recent_graduate'
        ? 'Fresh Graduate'
        : 'Independent Contributor'

  const summaryLines = lines.slice(0, 5).filter((l) => l.length > 35 && !l.includes('@'))
  const bio = summaryLines.length
    ? summaryLines.slice(0, 2).join(' ').slice(0, 420)
    : `${roleLabel} focused on ${topSkills}. Ready to deliver structured SME projects and build verified Proof of Work.`

  return {
    headline: `${roleLabel} · ${topSkills}`,
    bio,
    backgroundType,
    skills,
    interests: ['African SME Growth', 'Practical Project Delivery'],
    qualifications,
    portfolioItems,
    extractedText: normalized,
    filename,
    saved: true,
  }
}

export interface FieldSuggestion {
  field: string
  category: string
  suggestedSkills: string[]
}

export const FIELD_SUGGESTIONS: FieldSuggestion[] = [
  {
    field: 'Software Engineer',
    category: 'Technology & Software',
    suggestedSkills: ['React', 'TypeScript', 'Python', 'FastAPI', 'SQL', 'Git'],
  },
  {
    field: 'Full-Stack Web Developer',
    category: 'Technology & Software',
    suggestedSkills: ['React', 'Node.js', 'Python', 'PostgreSQL', 'Tailwind CSS', 'REST APIs'],
  },
  {
    field: 'Mobile App Developer',
    category: 'Technology & Software',
    suggestedSkills: ['Flutter', 'React Native', 'TypeScript', 'REST APIs', 'Mobile Money Integration'],
  },
  {
    field: 'Graphic Designer',
    category: 'Graphic Design & Creative',
    suggestedSkills: ['Figma', 'Canva', 'Adobe Illustrator', 'Adobe Photoshop', 'Brand Identity', 'Logo Design'],
  },
  {
    field: 'UI/UX Designer',
    category: 'Graphic Design & Creative',
    suggestedSkills: ['Figma', 'UI/UX Design', 'Responsive Web Design', 'Prototyping'],
  },
  {
    field: 'Digital Marketer & Social Media Manager',
    category: 'Digital Marketing',
    suggestedSkills: ['Social Media Management', 'Digital Marketing', 'Content Strategy', 'Copywriting', 'SEO'],
  },
  {
    field: 'Product Photographer & Video Editor',
    category: 'Graphic Design & Creative',
    suggestedSkills: ['Product Photography', 'Video Editing', 'Canva', 'Content Strategy'],
  },
  {
    field: 'Data Analyst & Bookkeeper',
    category: 'Business & Professional',
    suggestedSkills: ['Data Analysis', 'Excel', 'SQL', 'Power BI', 'Bookkeeping'],
  },
]

function mapBackendContributor(raw: any): ContributorProfile {
  if (raw.fullName) return raw as ContributorProfile
  const rawAvatar = raw.avatar_url || undefined
  const avatarUrl =
    rawAvatar && !rawAvatar.toLowerCase().includes('googleusercontent.com')
      ? rawAvatar
      : undefined
  return {
    id: raw.id,
    userId: raw.user_id || undefined,
    fullName: raw.full_name || 'Contributor',
    country: raw.country || 'Africa',
    city: raw.city || '',
    avatarUrl,
    coverImageUrl: raw.cover_image_url || undefined,
    headline: raw.headline || '',
    bio: raw.bio || '',
    primaryField: raw.primary_field || undefined,
    offeredFields: raw.offered_fields || [],
    backgroundType: raw.background_type || 'self_taught',
    availability: raw.availability || 'available',
    hourlyRateUsd: raw.hourly_rate_usd ?? undefined,
    completedProjectsCount: raw.completed_projects_count ?? 0,
    skills: raw.skills || [],
    qualifications: raw.qualifications || [],
    interests: raw.interests || [],
    socialLinks: raw.social_links || {},
    portfolio: raw.portfolio_items || raw.portfolio || [],
    proofOfWork: raw.proof_of_work || [],
    reviews: raw.reviews || [],
    resumeFilename: raw.resume_filename || undefined,
    resumeText: raw.resume_text || undefined,
    resumeUpdatedAt: raw.resume_updated_at || undefined,
    hasResume: Boolean(raw.has_resume ?? raw.resume_text),
    matchScore: raw.match_score ?? undefined,
  }
}

export const contributorService = {
  async listContributors(): Promise<ContributorProfile[]> {
    if (env.useMockData) {
      await delay(300)
      return MOCK_CONTRIBUTORS
    }
    try {
      const { data } = await apiClient.get<any[]>('/contributors')
      const mapped = data.map(mapBackendContributor)
      return mapped.length > 0 ? mapped : MOCK_CONTRIBUTORS
    } catch {
      return MOCK_CONTRIBUTORS
    }
  },

  async getContributorById(id: string): Promise<ContributorProfile | undefined> {
    if (env.useMockData || id.startsWith('con-')) {
      if (env.useMockData) await delay(200)
      return MOCK_CONTRIBUTORS.find((c) => c.id === id)
    }
    try {
      const { data } = await apiClient.get<any>(`/contributors/${id}`)
      return mapBackendContributor(data)
    } catch {
      return undefined
    }
  },

  async matchContributorsForProject(projectId: string): Promise<ContributorProfile[]> {
    if (env.useMockData || projectId.startsWith('proj-mensah')) {
      if (env.useMockData) await delay(350)
      return [...MOCK_CONTRIBUTORS].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    }
    try {
      const { data } = await apiClient.post<any[]>('/ai/match-contributors', {
        project_id: projectId,
      })
      const mapped = data.map(mapBackendContributor)
      return mapped.length > 0
        ? mapped
        : [...MOCK_CONTRIBUTORS].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    } catch {
      return [...MOCK_CONTRIBUTORS].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    }
  },

  async parseResumeFile(file: File): Promise<ResumeParseResult> {
    if (env.useMockData) {
      await delay(650)
      const text = await file.text()
      const cleanText =
        text && text.replace(/[^\x20-\x7E\n\r\t]/g, '').trim().length > 30
          ? text
          : `Resume uploaded: ${file.name}\nSelf-taught builder & graduate with hands-on skills in React, TypeScript, Python, Canva, Brand Identity, Social Media Management.\nPersonal Projects:\nLocal SME Storefront Prototype: Built a responsive catalogue and WhatsApp ordering page.`;
      return parseResumeLocally(cleanText, file.name)
    }
    const formData = new FormData()
    formData.append('file', file)
    formData.append('save_to_profile', 'true')
    const { data } = await apiClient.post<{
      headline: string
      bio: string
      background_type: ResumeParseResult['backgroundType']
      skills: string[]
      interests: string[]
      qualifications: string[]
      portfolio_items: Array<{ id?: string; title: string; description: string; skills_used?: string[]; link?: string; category?: string }>
      extracted_text: string
      saved: boolean
    }>('/contributors/resume/parse', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return {
      headline: data.headline,
      bio: data.bio,
      backgroundType: data.background_type,
      skills: data.skills,
      interests: data.interests,
      qualifications: data.qualifications,
      portfolioItems: (data.portfolio_items || []).map((p, i) => ({
        id: p.id || `port-${i}`,
        title: p.title,
        description: p.description,
        skillsUsed: p.skills_used || [],
        link: p.link,
        category: p.category || 'Personal Build',
      })),
      extractedText: data.extracted_text,
      filename: file.name,
      saved: data.saved,
    }
  },

  async parseResumeText(resumeText: string, filename = 'typed-profile.txt'): Promise<ResumeParseResult> {
    if (env.useMockData) {
      await delay(500)
      return parseResumeLocally(resumeText, filename)
    }
    const { data } = await apiClient.post<{
      headline: string
      bio: string
      background_type: ResumeParseResult['backgroundType']
      skills: string[]
      interests: string[]
      qualifications: string[]
      portfolio_items: Array<{ id?: string; title: string; description: string; skills_used?: string[]; link?: string; category?: string }>
      extracted_text: string
      saved: boolean
    }>('/contributors/resume/parse-text', {
      resume_text: resumeText,
      filename,
      save_to_profile: true,
    })
    return {
      headline: data.headline,
      bio: data.bio,
      backgroundType: data.background_type,
      skills: data.skills,
      interests: data.interests,
      qualifications: data.qualifications,
      portfolioItems: (data.portfolio_items || []).map((p, i) => ({
        id: p.id || `port-${i}`,
        title: p.title,
        description: p.description,
        skillsUsed: p.skills_used || [],
        link: p.link,
        category: p.category || 'Personal Build',
      })),
      extractedText: data.extracted_text,
      filename,
      saved: data.saved,
    }
  },

  async updateProfile(payload: {
    headline: string
    bio: string
    primaryField?: string
    offeredFields?: string[]
    coverImageUrl?: string
    backgroundType: ContributorProfile['backgroundType']
    availability: ContributorProfile['availability']
    skills: string[]
    qualifications: string[]
    socialLinks?: Record<string, string>
    portfolio: PortfolioItem[]
    resumeFilename?: string
    resumeText?: string
  }): Promise<void> {
    if (env.useMockData) {
      await delay(300)
      return
    }
    const body: Record<string, unknown> = {
      headline: payload.headline,
      bio: payload.bio,
      primary_field: payload.primaryField,
      background_type: payload.backgroundType,
      availability: payload.availability,
      skills: payload.skills,
      qualifications: payload.qualifications,
      social_links: payload.socialLinks,
      portfolio_items: payload.portfolio.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        skills_used: p.skillsUsed,
        link: p.link,
        github_url: p.githubUrl,
        image_url: p.imageUrl,
        preview_title: p.previewTitle,
        preview_description: p.previewDescription,
        preview_image: p.previewImage,
        preview_domain: p.previewDomain,
        category: p.category,
      })),
      resume_filename: payload.resumeFilename,
      resume_text: payload.resumeText,
    }
    if (payload.offeredFields !== undefined) body.offered_fields = payload.offeredFields
    if (payload.coverImageUrl !== undefined) body.cover_image_url = payload.coverImageUrl
    await apiClient.patch('/contributors/profile', body)
  },

  async updateCoverImage(coverImageUrl: string): Promise<void> {
    if (env.useMockData) {
      await delay(200)
      return
    }
    await apiClient.patch('/contributors/profile', {
      cover_image_url: coverImageUrl,
    })
  },

  async previewWorkLink(url: string): Promise<{
    url: string
    domain: string
    title: string
    description: string
    imageUrl?: string
  }> {
    const normalized = url.trim().startsWith('http') ? url.trim() : `https://${url.trim()}`
    if (env.useMockData) {
      await delay(450)
      let domain = normalized.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]
      return {
        url: normalized,
        domain,
        title: `${domain}, Live Project Showcase`,
        description: `Interactive preview of published work hosted on ${domain}.`,
      }
    }
    const { data } = await apiClient.post<{
      url: string
      domain: string
      title: string
      description: string
      image_url?: string
    }>('/contributors/work/preview-link', { url: normalized })
    return {
      url: data.url,
      domain: data.domain,
      title: data.title,
      description: data.description,
      imageUrl: data.image_url,
    }
  },

  async structureWorkItem(payload: {
    workField: string
    rawNotes: string
    githubUrl?: string
    liveUrl?: string
  }): Promise<{
    title: string
    description: string
    category: string
    skillsUsed: string[]
    githubUrl?: string
    link?: string
    aiStructured: boolean
  }> {
    if (env.useMockData) {
      await delay(450)
      const lower = `${payload.workField} ${payload.rawNotes}`.toLowerCase()
      const matchedSkills = KNOWN_SKILLS.filter((s) => lower.includes(s.toLowerCase()))
      const matchField = FIELD_SUGGESTIONS.find((f) =>
        f.field.toLowerCase().includes(payload.workField.toLowerCase())
      )
      const skillsUsed = matchedSkills.length
        ? matchedSkills.slice(0, 5)
        : (matchField?.suggestedSkills.slice(0, 4) ?? ['React', 'TypeScript'])
      const firstSentence = payload.rawNotes.split(/[.!?\n]/)[0].trim()
      return {
        title: firstSentence.length >= 8 ? firstSentence.slice(0, 72) : `${payload.workField} Showcase`,
        description:
          payload.rawNotes.trim().length > 75
            ? payload.rawNotes.trim()
            : `Built and structured for ${payload.workField}: ${payload.rawNotes.trim()}.${payload.githubUrl ? ' Source code linked on GitHub.' : ''}`,
        category: matchField?.category ?? 'Personal Build',
        skillsUsed,
        githubUrl: payload.githubUrl || undefined,
        link: payload.liveUrl || undefined,
        aiStructured: true,
      }
    }
    const { data } = await apiClient.post<{
      title: string
      description: string
      category: string
      skills_used: string[]
      github_url?: string
      link?: string
      ai_structured: boolean
    }>('/contributors/work/structure', {
      work_field: payload.workField,
      raw_notes: payload.rawNotes,
      github_url: payload.githubUrl || undefined,
      live_url: payload.liveUrl || undefined,
    })
    return {
      title: data.title,
      description: data.description,
      category: data.category,
      skillsUsed: data.skills_used,
      githubUrl: data.github_url,
      link: data.link,
      aiStructured: data.ai_structured,
    }
  },
}
