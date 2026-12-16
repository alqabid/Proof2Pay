import passportAbenaImg from '@/assets/passport-abena.jpg'
import passportChidiImg from '@/assets/passport-chidi.jpg'
import passportKivuImg from '@/assets/passport-kivu.jpg'
import passportRiftImg from '@/assets/passport-riftvalley.jpg'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'

export interface JobVacancy {
  id: string
  posterId?: string | null
  posterName: string
  companyName?: string | null
  postAs: 'company' | 'personal'
  posterAvatarUrl?: string | null
  title: string
  category: string
  employmentType: 'Full-time' | 'Part-time' | 'Contract' | 'Internship' | string
  workMode: 'Remote' | 'Hybrid' | 'On-site' | string
  location: string
  salaryMin?: number | null
  salaryMax?: number | null
  currency: string
  payPeriod: 'month' | 'year' | 'project' | string
  summary: string
  requirements: string[]
  responsibilities: string[]
  applicationDeadline?: string | null
  status: string
  applicantCount: number
  createdAt: string
}

export interface VacancyApplication {
  id: string
  vacancyId: string
  applicantId?: string | null
  applicantName: string
  applicantEmail: string
  applicantPhone?: string | null
  applicantAvatarUrl?: string | null
  applicantVerifiedPowCount?: number
  location: string
  portfolioOrCvUrl?: string | null
  coverNote: string
  status: 'pending' | 'shortlisted' | 'hired' | 'declined'
  createdAt: string
}

const LOCAL_VACANCIES_KEY = 'proof2pay_local_vacancies'
const LOCAL_APPS_KEY = 'proof2pay_local_vacancy_apps'

export const SEED_VACANCIES: JobVacancy[] = [
  {
    id: 'vac-kivu-dev',
    posterName: 'Jean-Paul Habimana',
    companyName: 'Kivu Tech Studio',
    postAs: 'company',
    posterAvatarUrl: passportKivuImg,
    title: 'Junior Full-Stack Developer',
    category: 'Technology & Software',
    employmentType: 'Full-time',
    workMode: 'Remote',
    location: 'Kigali, Rwanda (Pan-African Remote)',
    salaryMin: 550,
    salaryMax: 950,
    currency: 'USD',
    payPeriod: 'month',
    summary:
      'Join our growing product team building web tools and mobile money integrations for East and West African SMEs.',
    requirements: [
      'Practical skills in React, TypeScript, or Python/FastAPI',
      'At least 1 personal build, portfolio link, or Proof of Work project',
      'No university degree or 3-year CV gate required',
    ],
    responsibilities: [
      'Build clean, mobile-friendly frontend screens and API endpoints',
      'Collaborate with designers and product leads in weekly sprints',
    ],
    status: 'open',
    applicantCount: 4,
    createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
  },
  {
    id: 'vac-adire-social',
    posterName: 'Chidi Okonkwo',
    companyName: 'Adire & Co. Retail',
    postAs: 'company',
    posterAvatarUrl: passportChidiImg,
    title: 'Social Media & Brand Content Lead',
    category: 'Digital Marketing',
    employmentType: 'Part-time',
    workMode: 'Hybrid',
    location: 'Lagos, Nigeria',
    salaryMin: 180000,
    salaryMax: 320000,
    currency: 'NGN',
    payPeriod: 'month',
    summary:
      'Own our weekly Instagram, TikTok, and WhatsApp catalog content to turn followers into repeat buyers.',
    requirements: [
      'Strong eye for short-form video, Canva, or graphic design',
      'Ability to write clear, warm product captions',
      'Portfolio or sample social posts',
    ],
    responsibilities: [
      'Plan and publish 4 posts/reels per week',
      'Respond to campaign comments and track weekly inquiries',
    ],
    status: 'open',
    applicantCount: 7,
    createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
  },
  {
    id: 'vac-rift-ops',
    posterName: 'Amina Wanjiku',
    companyName: 'Rift Valley Roasters',
    postAs: 'company',
    posterAvatarUrl: passportRiftImg,
    title: 'E-Commerce & Customer Support Associate',
    category: 'Business & Professional',
    employmentType: 'Full-time',
    workMode: 'On-site',
    location: 'Nairobi, Kenya',
    salaryMin: 45000,
    salaryMax: 75000,
    currency: 'KES',
    payPeriod: 'month',
    summary:
      'Manage daily online coffee orders, coordinate rider dispatches, and keep our digital storefront updated.',
    requirements: [
      'Comfortable with spreadsheets, WhatsApp Business, and online orders',
      'Clear written and spoken communication',
    ],
    responsibilities: [
      'Confirm incoming wholesale & retail orders',
      'Update stock availability and weekly sales sheets',
    ],
    status: 'open',
    applicantCount: 3,
    createdAt: new Date(Date.now() - 86400_000 * 4).toISOString(),
  },
  {
    id: 'vac-abena-design',
    posterName: 'Abena Osei',
    companyName: null,
    postAs: 'personal',
    posterAvatarUrl: passportAbenaImg,
    title: 'Graphic Designer (Packaging & Flyers)',
    category: 'Graphic Design & Creative',
    employmentType: 'Contract',
    workMode: 'Remote',
    location: 'Accra, Ghana (Remote)',
    salaryMin: 250,
    salaryMax: 450,
    currency: 'USD',
    payPeriod: 'month',
    summary:
      'Ongoing monthly design support for small food and retail businesses needing labels, menus, and promotional flyers.',
    requirements: [
      'Figma, Canva, Illustrator, or Photoshop skills',
      'Fast turnaround and clean print-ready exports',
    ],
    responsibilities: [
      'Design packaging labels and promotional flyers',
      'Deliver editable source files and print PDFs',
    ],
    status: 'open',
    applicantCount: 2,
    createdAt: new Date(Date.now() - 86400_000 * 5).toISOString(),
  },
]

function mapBackendVacancy(raw: any): JobVacancy {
  return {
    id: raw.id,
    posterId: raw.poster_id,
    posterName: raw.poster_name,
    companyName: raw.company_name,
    postAs: raw.post_as || 'company',
    posterAvatarUrl: raw.poster_avatar_url,
    title: raw.title,
    category: raw.category,
    employmentType: raw.employment_type,
    workMode: raw.work_mode,
    location: raw.location,
    salaryMin: raw.salary_min,
    salaryMax: raw.salary_max,
    currency: raw.currency || 'USD',
    payPeriod: raw.pay_period || 'month',
    summary: raw.summary,
    requirements: raw.requirements || [],
    responsibilities: raw.responsibilities || [],
    applicationDeadline: raw.application_deadline,
    status: raw.status || 'open',
    applicantCount: raw.applicant_count ?? 0,
    createdAt: raw.created_at || new Date().toISOString(),
  }
}

function mapBackendApp(raw: any): VacancyApplication {
  return {
    id: raw.id,
    vacancyId: raw.vacancy_id,
    applicantId: raw.applicant_id ?? null,
    applicantName: raw.applicant_name,
    applicantEmail: raw.applicant_email,
    applicantPhone: raw.applicant_phone,
    applicantAvatarUrl: raw.applicant_avatar_url ?? null,
    applicantVerifiedPowCount: raw.applicant_verified_pow_count ?? 0,
    location: raw.location || '',
    portfolioOrCvUrl: raw.portfolio_or_cv_url,
    coverNote: raw.cover_note,
    status: raw.status || 'pending',
    createdAt: raw.created_at || new Date().toISOString(),
  }
}

function getLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T[]) : []
  } catch {
    return []
  }
}

function saveLocal<T>(key: string, items: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items))
  } catch {
    // ignore storage errors
  }
}

export const hiringService = {
  async listVacancies(): Promise<JobVacancy[]> {
    const local = getLocal<JobVacancy>(LOCAL_VACANCIES_KEY)
    if (env.useMockData) {
      return [...local, ...SEED_VACANCIES]
    }
    try {
      const { data } = await apiClient.get<any[]>('/hiring/vacancies')
      const remote = data.map(mapBackendVacancy)
      return [...local, ...remote, ...SEED_VACANCIES.filter((s) => !remote.some((r) => r.id === s.id))]
    } catch {
      return [...local, ...SEED_VACANCIES]
    }
  },

  async createVacancy(payload: {
    posterName: string
    companyName?: string
    postAs: 'company' | 'personal'
    posterAvatarUrl?: string
    title: string
    category: string
    employmentType: string
    workMode: string
    location: string
    salaryMin?: number
    salaryMax?: number
    currency: string
    payPeriod: string
    summary: string
    requirements: string[]
    responsibilities: string[]
  }): Promise<JobVacancy> {
    if (!env.useMockData) {
      try {
        const { data } = await apiClient.post<any>('/hiring/vacancies', {
          poster_name: payload.posterName,
          company_name: payload.companyName,
          post_as: payload.postAs,
          poster_avatar_url: payload.posterAvatarUrl,
          title: payload.title,
          category: payload.category,
          employment_type: payload.employmentType,
          work_mode: payload.workMode,
          location: payload.location,
          salary_min: payload.salaryMin,
          salary_max: payload.salaryMax,
          currency: payload.currency,
          pay_period: payload.payPeriod,
          summary: payload.summary,
          requirements: payload.requirements,
          responsibilities: payload.responsibilities,
        })
        return mapBackendVacancy(data)
      } catch {
        // fallback to local persistence if offline
      }
    }

    const created: JobVacancy = {
      id: `vac-${Date.now()}`,
      ...payload,
      status: 'open',
      applicantCount: 0,
      createdAt: new Date().toISOString(),
    }
    const local = getLocal<JobVacancy>(LOCAL_VACANCIES_KEY)
    saveLocal(LOCAL_VACANCIES_KEY, [created, ...local])
    return created
  },

  async applyToVacancy(
    vacancyId: string,
    payload: {
      applicantName: string
      applicantEmail: string
      applicantPhone?: string
      location: string
      portfolioOrCvUrl?: string
      coverNote: string
    }
  ): Promise<VacancyApplication> {
    if (!env.useMockData && !vacancyId.startsWith('vac-')) {
      try {
        const { data } = await apiClient.post<any>(`/hiring/vacancies/${vacancyId}/apply`, {
          applicant_name: payload.applicantName,
          applicant_email: payload.applicantEmail,
          applicant_phone: payload.applicantPhone,
          location: payload.location,
          portfolio_or_cv_url: payload.portfolioOrCvUrl,
          cover_note: payload.coverNote,
        })
        return mapBackendApp(data)
      } catch {
        // fallback locally
      }
    }

    const app: VacancyApplication = {
      id: `vapp-${Date.now()}`,
      vacancyId,
      ...payload,
      status: 'pending',
      createdAt: new Date().toISOString(),
    }
    const apps = getLocal<VacancyApplication>(LOCAL_APPS_KEY)
    saveLocal(LOCAL_APPS_KEY, [app, ...apps])
    return app
  },

  async listApplications(vacancyId: string): Promise<VacancyApplication[]> {
    const localApps = getLocal<VacancyApplication>(LOCAL_APPS_KEY).filter((a) => a.vacancyId === vacancyId)
    if (!env.useMockData && !vacancyId.startsWith('vac-')) {
      try {
        const { data } = await apiClient.get<any[]>(`/hiring/vacancies/${vacancyId}/applications`)
        return [...localApps, ...data.map(mapBackendApp)]
      } catch {
        return localApps
      }
    }
    return localApps
  },

  async updateApplicationStatus(
    applicationId: string,
    status: VacancyApplication['status']
  ): Promise<void> {
    const apps = getLocal<VacancyApplication>(LOCAL_APPS_KEY)
    if (apps.some((a) => a.id === applicationId)) {
      saveLocal(
        LOCAL_APPS_KEY,
        apps.map((a) => (a.id === applicationId ? { ...a, status } : a))
      )
      return
    }
    if (!env.useMockData) {
      await apiClient.patch(`/hiring/applications/${applicationId}`, { status })
    }
  },

  async deleteVacancy(vacancyId: string): Promise<void> {
    const local = getLocal<JobVacancy>(LOCAL_VACANCIES_KEY).filter((v) => v.id !== vacancyId)
    saveLocal(LOCAL_VACANCIES_KEY, local)
    if (!env.useMockData && !vacancyId.startsWith('vac-')) {
      await apiClient.delete(`/hiring/vacancies/${vacancyId}`)
    }
  },
}
