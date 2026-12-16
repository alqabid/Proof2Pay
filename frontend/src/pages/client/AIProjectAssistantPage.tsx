import { useRef, useState } from 'react'
import {
  ArrowRight,
  Briefcase,
  Camera,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  FileText,
  HelpCircle,
  Loader2,
  Megaphone,
  Mic,
  PenTool,
  Plus,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import {
  useAnalyzeBusinessRequest,
  useCreateProject,
  useSubmitClarifications,
} from '@/hooks/useQueries'
import { cn, formatCurrency } from '@/lib/utils'
import { projectService } from '@/services/projectService'
import type { AIProjectAnalysisResponse, Project, ProjectTrack, ServiceCategory } from '@/types'

interface QuickTemplate {
  id: string
  label: string
  subtitle: string
  category: ServiceCategory
  icon: typeof Code2
  title: string
  overview: string
  services: string[]
  skills: string[]
  deliverables: string[]
  budgetMin: number
  budgetMax: number
  durationWeeks: number
}

const VISUAL_TEMPLATES: QuickTemplate[] = [
  {
    id: 'web',
    label: 'Website & Online Orders',
    subtitle: 'Let customers browse & pay online',
    category: 'Technology & Software',
    icon: Code2,
    title: 'Mobile-Friendly Business Website & Order Portal',
    overview: 'A clean, fast website where customers can view products, ask questions on WhatsApp, and place orders easily on their phones.',
    services: ['Website Design & Build', 'Mobile Money / WhatsApp Checkout'],
    skills: ['React', 'Responsive Web Design', 'UI/UX Design', 'Paystack'],
    deliverables: ['Mobile-first website', 'Product/service catalogue', 'WhatsApp & payment integration'],
    budgetMin: 300,
    budgetMax: 650,
    durationWeeks: 4,
  },
  {
    id: 'brand',
    label: 'Logo, Packaging & Branding',
    subtitle: 'Look professional & stand out',
    category: 'Graphic Design & Creative',
    icon: PenTool,
    title: 'Brand Identity, Logo & Product Packaging Design',
    overview: 'Create a memorable logo, brand colours, and clean product packaging/labels ready for printing and social media.',
    services: ['Logo Design', 'Brand Guidelines', 'Packaging Mockups'],
    skills: ['Brand Identity', 'Logo Design', 'Adobe Illustrator', 'Figma', 'Canva'],
    deliverables: ['Primary & secondary logo files', 'Colour & font guide', 'Print-ready packaging labels'],
    budgetMin: 180,
    budgetMax: 400,
    durationWeeks: 3,
  },
  {
    id: 'social',
    label: 'Social Media & Customers',
    subtitle: 'Grow Instagram, TikTok & sales',
    category: 'Digital Marketing',
    icon: Megaphone,
    title: 'Social Media Growth & Customer Engagement Campaign',
    overview: 'Plan daily content, design engaging posts/reels, and attract steady customer inquiries across Instagram, TikTok, and WhatsApp.',
    services: ['Social Media Management', 'Content Calendar', 'Ad Creatives'],
    skills: ['Social Media Management', 'Digital Marketing', 'Copywriting', 'Canva'],
    deliverables: ['30-day content calendar', '15 branded post & reel templates', 'Audience growth report'],
    budgetMin: 150,
    budgetMax: 350,
    durationWeeks: 4,
  },
  {
    id: 'photo',
    label: 'Product Photos, Video & Models',
    subtitle: 'Shoots, reels & visual showcases',
    category: 'Graphic Design & Creative',
    icon: Camera,
    title: 'Product Photography, Short Video & Visual Showcase',
    overview: 'Capture crisp, natural product photos and short promo clips for our website, flyers, and social pages.',
    services: ['Product Photography', 'Video Editing', 'Creative Direction'],
    skills: ['Product Photography', 'Video Editing', 'Modeling & Fashion', 'Lightroom'],
    deliverables: ['20 edited high-res photos', '3 short promo reels', 'Web-ready image pack'],
    budgetMin: 160,
    budgetMax: 380,
    durationWeeks: 2,
  },
  {
    id: 'ops',
    label: 'Bookkeeping, Data & Operations',
    subtitle: 'Track stock, sales & records',
    category: 'Business & Professional',
    icon: TrendingUp,
    title: 'Sales, Inventory & Bookkeeping Setup',
    overview: 'Organize daily sales, track inventory levels, and set up simple reporting so we always know our profit and stock.',
    services: ['Bookkeeping Setup', 'Inventory Dashboard', 'Process Templates'],
    skills: ['Bookkeeping', 'Excel', 'Data Analysis', 'SQL'],
    deliverables: ['Clean sales & expense tracker', 'Inventory alert sheet/dashboard', 'Staff handover guide'],
    budgetMin: 200,
    budgetMax: 450,
    durationWeeks: 3,
  },
  {
    id: 'custom',
    label: 'Custom / Other Work',
    subtitle: 'Enter your own services & skills',
    category: 'Business & Professional',
    icon: Briefcase,
    title: '',
    overview: '',
    services: [],
    skills: [],
    deliverables: [],
    budgetMin: 200,
    budgetMax: 500,
    durationWeeks: 3,
  },
]

const EXAMPLE_STORIES = [
  {
    label: 'Bakery / Food Shop',
    text: 'I bake meat pies and cakes in Kumasi. People love them, but I want better branding, social media visibility, and a simple way for customers to order online.',
  },
  {
    label: 'Fashion / Clothing Brand',
    text: 'I sell clothes through WhatsApp, and I want a clean lookbook shoot, product catalog, and Instagram growth so more people buy from outside my area.',
  },
]

const BUDGET_PRESETS = [
  { label: '$100 – $250', min: 100, max: 250 },
  { label: '$250 – $500', min: 250, max: 500 },
  { label: '$500 – $1,000', min: 500, max: 1000 },
  { label: '$1,000+', min: 1000, max: 2000 },
]

const WEEK_PRESETS = [2, 3, 4, 6, 8]

export function AIProjectAssistantPage({ publicShell = false }: { publicShell?: boolean } = {}) {
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const analyzeMutation = useAnalyzeBusinessRequest()
  const clarifyMutation = useSubmitClarifications()
  const createProjectMutation = useCreateProject()

  const [mode, setMode] = useState<'visual' | 'ai'>('ai')
  const [authPromptOpen, setAuthPromptOpen] = useState(false)
  const [showFullDetails, setShowFullDetails] = useState(false)
  const [listening, setListening] = useState(false)

  // Project Builder state (populated by AI diagnosis or written from scratch)
  const [category] = useState<ServiceCategory>('Technology & Software')
  const [title, setTitle] = useState(VISUAL_TEMPLATES[0].title)
  const [overview, setOverview] = useState(VISUAL_TEMPLATES[0].overview)
  const [services, setServices] = useState<string[]>(VISUAL_TEMPLATES[0].services)
  const [serviceDraft, setServiceDraft] = useState('')
  const [skills, setSkills] = useState<string[]>(VISUAL_TEMPLATES[0].skills)
  const [skillDraft, setSkillDraft] = useState('')
  const [deliverables, setDeliverables] = useState<string[]>(VISUAL_TEMPLATES[0].deliverables)
  const [deliverableDraft, setDeliverableDraft] = useState('')
  const [budgetMin, setBudgetMin] = useState(VISUAL_TEMPLATES[0].budgetMin)
  const [budgetMax, setBudgetMax] = useState(VISUAL_TEMPLATES[0].budgetMax)
  const [durationWeeks, setDurationWeeks] = useState(VISUAL_TEMPLATES[0].durationWeeks)
  const [country, setCountry] = useState(user?.country || 'Ghana')
  const [currency, setCurrency] = useState<'USD' | 'GHS' | 'NGN' | 'KES' | 'ZAR' | 'RWF' | 'EGP' | 'XOF'>('USD')
  const [postAs, setPostAs] = useState<'personal' | 'company'>('personal')
  const [customCompanyName, setCustomCompanyName] = useState('')

  const resolvedBusinessHeader =
    postAs === 'company'
      ? customCompanyName.trim() || 'Your Company Name'
      : user?.fullName || 'Your Name'

  const recognitionRef = useRef<{ stop: () => void } | null>(null)
  const [interimVoice, setInterimVoice] = useState('')
  const [editableTracks, setEditableTracks] = useState<ProjectTrack[]>([])
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([])
  const [publishingBatch, setPublishingBatch] = useState(false)

  const handleVoicePitch = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop()
      setListening(false)
      setInterimVoice('')
      return
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition
    if (!SpeechRec) return

    const rec = new SpeechRec()
    rec.lang = 'en-US'
    rec.continuous = true
    rec.interimResults = true
    recognitionRef.current = rec
    setListening(true)
    setInterimVoice('')

    rec.onresult = (event: any) => {
      let finalChunk = ''
      let interimChunk = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || ''
        if (event.results[i].isFinal) {
          finalChunk += `${piece} `
        } else {
          interimChunk += piece
        }
      }
      if (finalChunk.trim()) {
        setDescription((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()))
      }
      setInterimVoice(interimChunk.trim())
    }
    rec.onerror = () => {
      setListening(false)
      setInterimVoice('')
    }
    rec.onend = () => {
      setListening(false)
      setInterimVoice('')
    }
    rec.start()
  }

  const handleSwitchToScratch = () => {
    setMode('visual')
    if (title === VISUAL_TEMPLATES[0].title && !analysis) {
      setTitle('')
      setOverview('')
      setServices([])
      setSkills([])
      setDeliverables([])
    }
  }

  // AI Consultant state
  const [description, setDescription] = useState('')
  const [analysis, setAnalysis] = useState<AIProjectAnalysisResponse | null>(null)
  const [clarificationAnswers, setClarificationAnswers] = useState<Record<string, string>>({})
  const [publishedSuccess, setPublishedSuccess] = useState(false)

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault()
    if (description.trim().length < 10) return
    setPublishedSuccess(false)
    const result = await analyzeMutation.mutateAsync({
      description,
      country,
      currency: 'USD',
    })
    setAnalysis(result)
    // Sync AI output straight into editable fields so the user can still add/remove services & skills manually!
    setTitle(result.projectTitle)
    setOverview(result.projectOverview)
    setServices(result.recommendedServices)
    setSkills(result.requiredSkills)
    setDeliverables(result.deliverables)
    setBudgetMin(result.budgetEstimate.minimum ?? 250)
    setBudgetMax(result.budgetEstimate.maximum ?? 600)
    setDurationWeeks(result.estimatedDuration.maximumWeeks)
    const tracks = result.projectTracks ?? []
    setEditableTracks(tracks)
    setSelectedTrackIds(tracks.map((t) => t.trackId))
    setClarificationAnswers({})
  }

  const handleClarify = async () => {
    if (!analysis) return
    const updated = await clarifyMutation.mutateAsync({
      analysisId: analysis.analysisId,
      answers: clarificationAnswers,
    })
    setAnalysis(updated)
    setServices(updated.recommendedServices)
    setSkills(updated.requiredSkills)
    setDeliverables(updated.deliverables)
    setBudgetMin(updated.budgetEstimate.minimum ?? budgetMin)
    setBudgetMax(updated.budgetEstimate.maximum ?? budgetMax)
  }

  const handlePublish = async () => {
    if (!title.trim()) return
    if (postAs === 'company' && !customCompanyName.trim()) return
    if (!isAuthenticated) {
      setAuthPromptOpen(true)
      return
    }
    setAuthPromptOpen(false)

    const activeTracks = editableTracks.filter((t) => selectedTrackIds.includes(t.trackId))
    if (mode === 'ai' && activeTracks.length > 1) {
      setPublishingBatch(true)
      try {
        await projectService.createProjectsBatch(
          activeTracks.map((t) => ({
            clientId: user?.id || 'usr-mensah',
            clientName: user?.fullName || 'Kwame Mensah',
            clientBusiness: resolvedBusinessHeader,
            clientAvatarUrl: user?.avatarUrl,
            title: t.title,
            overview: t.overview,
            businessContext: description || overview,
            problemStatement: analysis?.identifiedProblem || overview,
            category: t.category,
            services: t.services,
            requiredSkills: t.requiredSkills,
            deliverables: t.deliverables,
            budgetMin: t.budgetMin,
            budgetMax: t.budgetMax,
            currency,
            durationWeeks: t.durationWeeks,
            location: `${user?.city || 'Accra'}, ${country} (Remote)`,
            status: 'open',
            aiGenerated: true,
          })),
        )
        setPublishedSuccess(true)
      } finally {
        setPublishingBatch(false)
      }
      return
    }

    await createProjectMutation.mutateAsync({
      clientId: user?.id || 'usr-mensah',
      clientName: user?.fullName || 'Kwame Mensah',
      clientBusiness: resolvedBusinessHeader,
      clientAvatarUrl: user?.avatarUrl,
      title: title.trim(),
      overview: overview.trim() || `Looking for support with ${services.join(', ') || title}.`,
      businessContext: description || overview,
      problemStatement: analysis?.identifiedProblem || overview,
      category,
      services: services.length ? services : [title],
      requiredSkills: skills,
      deliverables: deliverables.length ? deliverables : ['Completed work approved by client'],
      budgetMin,
      budgetMax,
      currency,
      durationWeeks,
      location: `${user?.city || 'Accra'}, ${country} (Remote)`,
      status: 'open',
      aiGenerated: mode === 'ai' && Boolean(analysis),
    })
    setPublishedSuccess(true)
  }

  const previewProject: Project = {
    id: 'preview',
    clientId: user?.id || 'usr-mensah',
    clientName: user?.fullName || 'Your Name',
    clientBusiness: resolvedBusinessHeader,
    clientAvatarUrl: user?.avatarUrl,
    title: title || 'Your Project Title',
    overview: overview || 'Tap a card or enter what you need, contributors see a clear summary here.',
    businessContext: '',
    problemStatement: '',
    category,
    services,
    requiredSkills: skills.length ? skills : ['Custom Skills'],
    deliverables,
    budgetMin,
    budgetMax,
    currency: 'USD',
    durationWeeks,
    location: `${user?.city || 'Accra'}, ${country}`,
    status: 'open',
    applicantCount: 0,
    createdAt: new Date().toISOString(),
    aiGenerated: mode === 'ai' && Boolean(analysis),
  }

  return (
    <div
      className={cn(
        'space-y-6 pb-12',
        publicShell && 'mx-auto max-w-[1300px] px-4 pt-28 pb-20 sm:px-6'
      )}
    >
      {/* Friendly Header + Mode Switcher */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest-700/75">
            AI Business Brief &amp; Project Builder
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-forest-900 sm:text-3xl">
            Post a Job, Your Way
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-forest-700/75">
            Speak or describe what you need in everyday English. We turn it into clear, scoped Jobs with fair budgets so specialists can apply right away.
          </p>
        </div>

        {/* Mode Switcher: AI Pitch -> Custom Tap & Build vs Write from Scratch */}
        <div className="inline-flex rounded-full border border-forest-900/10 bg-sand p-1">
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition',
              mode === 'ai' ? 'bg-forest-900 text-lime shadow-sm' : 'text-forest-800 hover:text-forest-950'
            )}
          >
            <Compass className="h-3.5 w-3.5" />
            AI Pitch &amp; Tap-to-Select
          </button>
          <button
            type="button"
            onClick={handleSwitchToScratch}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition',
              mode === 'visual' ? 'bg-forest-900 text-lime shadow-sm' : 'text-forest-800 hover:text-forest-950'
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Write from Scratch
          </button>
        </div>
      </div>

      {publishedSuccess && (
        <div className="flex flex-col justify-between gap-3 rounded-[24px] border border-lime/60 bg-lime/20 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-900 text-lime">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-semibold text-forest-900">
                Job Published to Marketplace!
              </p>
              <p className="text-xs text-forest-800/75">
                Builders across Africa can now review your brief, apply, and message you directly.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate('/opportunities')}>
              Browse Live Jobs
            </Button>
            <Button size="sm" onClick={() => navigate('/client/projects')}>
              My Posted Jobs <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {authPromptOpen && (
        <div className="flex flex-col justify-between gap-3 rounded-[24px] border border-forest-900/15 bg-sand p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-sm font-semibold text-forest-900">
              Your project brief is ready to publish!
            </p>
            <p className="text-xs text-forest-700">
              Sign in or create a free Business account so contributors can apply and message you.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate('/login')}>
              Sign In
            </Button>
            <Button size="sm" onClick={() => navigate('/signup?role=client')}>
              Create Business Account <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* MODE: Write from Scratch (Clean custom blank inputs right at the top) */}
      {mode === 'visual' && (
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Write Your Project Brief from Scratch</CardTitle>
              <CardDescription>
                Start with a clean slate — type your project title and describe what you need built.
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setMode('ai')}>
              <Compass className="h-3.5 w-3.5" />
              Use AI Pitch Instead
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="scratch-title">Project Title</Label>
              <Input
                id="scratch-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Inventory & Online Ordering Website for My Shop"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="scratch-overview">Describe What You Need Built</Label>
              <Textarea
                id="scratch-overview"
                rows={4}
                value={overview}
                onChange={(e) => setOverview(e.target.value)}
                placeholder="Write clearly what your business needs, who it is for, and what success looks like..."
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* MODE B: Guided Friendly AI Consultant */}
      {mode === 'ai' && (
        <Card>
          <CardHeader>
            <CardTitle>1. Tell Us in Everyday English</CardTitle>
            <CardDescription>
              Tap a starter story below or write a short sentence. Our AI turns it into a visual plan you can still edit freely.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {EXAMPLE_STORIES.map((story) => (
                <button
                  key={story.label}
                  type="button"
                  onClick={() => setDescription(story.text)}
                  className="cursor-pointer rounded-2xl border border-forest-900/10 bg-sand/50 p-3.5 text-left transition hover:bg-sand"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/65">
                    Try example · {story.label}
                  </span>
                  <p className="mt-1 line-clamp-2 text-xs text-forest-900">{story.text}</p>
                </button>
              ))}
            </div>

            <form onSubmit={handleAnalyze} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="business-description">
                    Speak or type your business problem in your own words
                  </Label>
                  <button
                    type="button"
                    onClick={handleVoicePitch}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all',
                      listening
                        ? 'border-forest-900 bg-forest-900 text-lime shadow-sm'
                        : 'border-forest-900/15 bg-white text-forest-900 hover:bg-sand'
                    )}
                  >
                    {listening ? (
                      <>
                        <span className="flex items-end gap-0.5 h-3">
                          <span className="w-0.5 animate-pulse rounded-full bg-lime h-2" />
                          <span className="w-0.5 animate-bounce rounded-full bg-lime h-3" />
                          <span className="w-0.5 animate-pulse rounded-full bg-lime h-2.5" />
                        </span>
                        <span>Done Speaking</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" />
                        <span>Speak Your Pitch</span>
                      </>
                    )}
                  </button>
                </div>
                {listening && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-forest-900/15 bg-forest-950 px-4 py-2.5 text-xs text-white">
                    <div className="flex items-center gap-2.5">
                      <span className="h-2 w-2 animate-ping rounded-full bg-lime" />
                      <span className="font-medium text-lime">Listening continuously...</span>
                      <span className="truncate text-white/75">
                        {interimVoice || 'Speak naturally at your own pace; tap Done Speaking when finished.'}
                      </span>
                    </div>
                  </div>
                )}
                <Textarea
                  id="business-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. My business isn't growing — I run it locally the normal way and want to modernize it so more customers buy from me..."
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="w-full space-y-1.5 sm:w-56">
                  <Label htmlFor="market-country">Market Country</Label>
                  <Input
                    id="market-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={analyzeMutation.isPending || description.trim().length < 10}>
                  {analyzeMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Building Visual Brief...
                    </>
                  ) : (
                    <>
                      <Compass className="h-4 w-4" />
                      Generate Visual Brief
                    </>
                  )}
                </Button>
              </div>
            </form>

            {/* AI Visual Diagnosis & Milestone Roadmap */}
            {analysis && (
              <div className="mt-4 space-y-4 border-t border-forest-900/10 pt-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-sand/60 p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/60">
                      Problem Identified
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-forest-900">
                      {analysis.identifiedProblem}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-sand/60 p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/60">
                      Goal
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-forest-900">
                      {analysis.primaryObjective}
                    </p>
                  </div>
                </div>

                {/* Interactive Solution Checklist (Tick what you agree on) */}
                {analysis.recommendedServices.length > 0 && (
                  <div className="rounded-2xl border border-forest-900/10 bg-white/85 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/60">
                          Recommended Business &amp; Tech Solutions
                        </p>
                        <p className="text-xs text-forest-700">
                          Tick the solutions you want included. Your budget range updates automatically (or type your own below).
                        </p>
                      </div>
                      <Badge variant="outline">
                        {services.length} of {analysis.recommendedServices.length} selected
                      </Badge>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {analysis.recommendedServices.map((svc) => {
                        const checked = services.includes(svc)
                        return (
                          <button
                            key={svc}
                            type="button"
                            onClick={() => {
                              const next = checked
                                ? services.filter((s) => s !== svc)
                                : [...services, svc]
                              setServices(next)
                              const ratio =
                                analysis.recommendedServices.length > 0
                                  ? Math.max(0.35, next.length / analysis.recommendedServices.length)
                                  : 1
                              const baseMin = analysis.budgetEstimate.minimum ?? 250
                              const baseMax = analysis.budgetEstimate.maximum ?? 600
                              setBudgetMin(Math.max(10, Math.round((baseMin * ratio) / 10) * 10))
                              setBudgetMax(Math.max(20, Math.round((baseMax * ratio) / 10) * 10))
                            }}
                            className={cn(
                              'flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition',
                              checked
                                ? 'border-forest-900 bg-forest-900 text-white'
                                : 'border-forest-900/15 bg-sand/40 text-forest-900 hover:bg-sand'
                            )}
                          >
                            <span
                              className={cn(
                                'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold',
                                checked
                                  ? 'border-lime bg-lime text-forest-950'
                                  : 'border-forest-900/25 bg-white text-transparent'
                              )}
                            >
                              ✓
                            </span>
                            <span className="text-xs font-semibold">{svc}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Split Specialist Project Tracks (Don't force a developer to do graphic design!) */}
                {editableTracks.length > 1 && (
                  <div className="rounded-2xl border border-forest-900/15 bg-sand/50 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/65">
                          Split into Separate Specialist Projects
                        </p>
                        <p className="text-xs text-forest-800">
                          Your pitch spans multiple crafts. We separated them so each specialist (Designer, Web Developer, Marketer) applies to their own project.
                        </p>
                      </div>
                      <Badge variant="default">
                        {selectedTrackIds.length} separate {selectedTrackIds.length === 1 ? 'project' : 'projects'}
                      </Badge>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {editableTracks.map((track) => {
                        const included = selectedTrackIds.includes(track.trackId)
                        return (
                          <div
                            key={track.trackId}
                            className={cn(
                              'rounded-2xl border p-4 transition-all',
                              included
                                ? 'border-forest-900 bg-white shadow-sm'
                                : 'border-forest-900/10 bg-white/50 opacity-65'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <Badge variant="outline" className="text-[10px]">
                                {track.category}
                              </Badge>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedTrackIds((prev) =>
                                    included ? prev.filter((id) => id !== track.trackId) : [...prev, track.trackId]
                                  )
                                }
                                className={cn(
                                  'cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition',
                                  included
                                    ? 'bg-forest-900 text-lime'
                                    : 'bg-sand text-forest-700 hover:bg-forest-900/10'
                                )}
                              >
                                {included ? '✓ Included' : '+ Include'}
                              </button>
                            </div>
                            <div className="mt-2.5 space-y-1">
                              <Label className="text-[10px] text-forest-700/70">Project Title (editable)</Label>
                              <Input
                                value={track.title}
                                onChange={(e) =>
                                  setEditableTracks((prev) =>
                                    prev.map((item) =>
                                      item.trackId === track.trackId
                                        ? { ...item, title: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="h-9 text-xs font-semibold text-forest-950"
                              />
                            </div>
                            <p className="mt-1.5 text-xs text-forest-700">{track.whySeparate}</p>
                            <div className="mt-2.5 flex flex-wrap gap-1">
                              {track.services.map((s) => (
                                <span
                                  key={s}
                                  className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-medium text-forest-900"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-2">
                              <div>
                                <Label className="text-[10px] text-forest-700/70">Min ({currency})</Label>
                                <Input
                                  type="number"
                                  min={1}
                                  value={track.budgetMin}
                                  onChange={(e) =>
                                    setEditableTracks((prev) =>
                                      prev.map((item) =>
                                        item.trackId === track.trackId
                                          ? { ...item, budgetMin: Number(e.target.value) || 0 }
                                          : item
                                      )
                                    )
                                  }
                                  className="mt-0.5 h-8 text-xs font-semibold"
                                />
                              </div>
                              <div>
                                <Label className="text-[10px] text-forest-700/70">Max ({currency})</Label>
                                <Input
                                  type="number"
                                  min={1}
                                  value={track.budgetMax}
                                  onChange={(e) =>
                                    setEditableTracks((prev) =>
                                      prev.map((item) =>
                                        item.trackId === track.trackId
                                          ? { ...item, budgetMax: Number(e.target.value) || 0 }
                                          : item
                                      )
                                    )
                                  }
                                  className="mt-0.5 h-8 text-xs font-semibold"
                                />
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Visual Milestone & Escrow Split Protection */}
                {analysis.suggestedMilestones.length > 0 && (
                  <div className="rounded-2xl border border-forest-900/10 bg-white/80 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/60">
                        Visual Milestone &amp; Escrow Split Roadmap
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-forest-900/5 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800">
                        <ShieldCheck className="h-3.5 w-3.5 text-forest-700" />
                        30% / 40% / 30% Protected Paystack Releases
                      </span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      {analysis.suggestedMilestones.map((m, idx) => (
                        <div key={m.id} className="rounded-xl border border-forest-900/10 bg-sand/40 p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-900 font-bold text-lime">
                              {idx + 1}
                            </span>
                            <span className="text-[11px] font-medium text-forest-700/70">
                              ~{m.estimatedDays} days
                            </span>
                          </div>
                          <p className="mt-2 font-display text-xs font-semibold text-forest-900">{m.title}</p>
                          <p className="mt-1 text-[11px] text-forest-700/75">{m.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {analysis.requiresClarification && analysis.clarificationQuestions.length > 0 && (
                  <div className="space-y-3 rounded-2xl border border-ochre/40 bg-ochre/10 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-forest-900">
                      <HelpCircle className="h-4 w-4 text-[#9a5b13]" />
                      Optional quick questions to sharpen the budget
                    </div>
                    {analysis.clarificationQuestions.map((q, idx) => (
                      <Input
                        key={idx}
                        placeholder={q}
                        value={clarificationAnswers[q] || ''}
                        onChange={(e) =>
                          setClarificationAnswers((prev) => ({ ...prev, [q]: e.target.value }))
                        }
                      />
                    ))}
                    <Button type="button" variant="outline" size="sm" onClick={handleClarify} disabled={clarifyMutation.isPending}>
                      <Send className="h-3.5 w-3.5" />
                      Refine Brief
                    </Button>
                  </div>
                )}
                {/* Quick Publish + Optional Full Customization Toggle */}
                <div className="flex flex-col gap-3 rounded-2xl border border-forest-900/15 bg-sand/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setShowFullDetails((prev) => !prev)}
                    className="cursor-pointer text-left text-xs font-semibold text-forest-800 underline hover:text-forest-950"
                  >
                    {showFullDetails
                      ? 'Hide Advanced Details & Deliverables'
                      : 'Customize Full Details, Skills & Deliverables (Optional)'}
                  </button>
                  <Button
                    type="button"
                    size="lg"
                    onClick={handlePublish}
                    disabled={
                      createProjectMutation.isPending ||
                      publishingBatch ||
                      !title.trim()
                    }
                  >
                    {createProjectMutation.isPending || publishingBatch
                      ? 'Publishing...'
                      : selectedTrackIds.length > 1
                        ? `Publish ${selectedTrackIds.length} Separate Jobs`
                        : 'Publish Job'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 2. Customize Services, Skills, Budget & Live Preview */}
      {(mode === 'visual' || showFullDetails || analysis) && (
      <div className={cn('grid gap-6', (mode === 'visual' || showFullDetails) ? 'lg:grid-cols-[1.25fr_1fr]' : 'lg:grid-cols-1')}>
        {(mode === 'visual' || showFullDetails) && (
        <Card>
          <CardHeader>
            <CardTitle>2. Services, Skills &amp; Budget (Fully Editable)</CardTitle>
            <CardDescription>
              Add or remove any service and skill manually, you are always in control.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="job-title">Job / Project Title</Label>
              <Input
                id="job-title"
                placeholder="e.g. Pastry Shop Website & Branding"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-2.5">
              <Label>Post this job as</Label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPostAs('personal')}
                  className={cn(
                    'cursor-pointer rounded-full px-4 py-2.5 text-xs font-semibold transition',
                    postAs === 'personal'
                      ? 'pill-glass-3d text-lime'
                      : 'pill-white-glass-3d text-forest-900'
                  )}
                >
                  Self ({user?.fullName || 'My Name'})
                </button>
                <button
                  type="button"
                  onClick={() => setPostAs('company')}
                  className={cn(
                    'cursor-pointer rounded-full px-4 py-2.5 text-xs font-semibold transition',
                    postAs === 'company'
                      ? 'pill-glass-3d text-lime'
                      : 'pill-white-glass-3d text-forest-900'
                  )}
                >
                  Company
                </button>
              </div>
              {postAs === 'company' ? (
                <div className="space-y-1 pt-1">
                  <Input
                    id="company-name-input"
                    placeholder="Type your company or business name..."
                    value={customCompanyName}
                    onChange={(e) => setCustomCompanyName(e.target.value)}
                  />
                  {!customCompanyName.trim() && (
                    <p className="text-[11px] font-medium text-[#9a5b13]">
                      Enter the company name you want shown on this job post.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-forest-700/75">
                  Uses your account name <span className="font-semibold text-forest-900">{user?.fullName || 'Your Name'}</span> automatically.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="job-overview">Short Summary (optional)</Label>
              <Textarea
                id="job-overview"
                rows={2}
                placeholder="A brief note on what you want done..."
                value={overview}
                onChange={(e) => setOverview(e.target.value)}
              />
            </div>

            {/* Manual Services */}
            <div className="space-y-2">
              <Label>Services Needed</Label>
              <div className="flex flex-wrap gap-1.5">
                {services.map((srv) => (
                  <Badge key={srv} variant="default" className="gap-1.5 pr-2">
                    {srv}
                    <button
                      type="button"
                      onClick={() => setServices((prev) => prev.filter((s) => s !== srv))}
                      className="cursor-pointer hover:text-clay"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Add any service (e.g. Logo Design, Tailoring, Video Shoot)..."
                  value={serviceDraft}
                  onChange={(e) => setServiceDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && serviceDraft.trim()) {
                      e.preventDefault()
                      if (!services.includes(serviceDraft.trim())) setServices((p) => [...p, serviceDraft.trim()])
                      setServiceDraft('')
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (serviceDraft.trim() && !services.includes(serviceDraft.trim())) {
                      setServices((p) => [...p, serviceDraft.trim()])
                    }
                    setServiceDraft('')
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Manual Required Skills */}
            <div className="space-y-2">
              <Label>Required Skills</Label>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((sk) => (
                  <Badge key={sk} variant="secondary" className="gap-1.5 pr-2">
                    {sk}
                    <button
                      type="button"
                      onClick={() => setSkills((prev) => prev.filter((s) => s !== sk))}
                      className="cursor-pointer hover:text-clay"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Add any skill (e.g. React, Figma, Modeling, Excel)..."
                  value={skillDraft}
                  onChange={(e) => setSkillDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && skillDraft.trim()) {
                      e.preventDefault()
                      if (!skills.includes(skillDraft.trim())) setSkills((p) => [...p, skillDraft.trim()])
                      setSkillDraft('')
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (skillDraft.trim() && !skills.includes(skillDraft.trim())) {
                      setSkills((p) => [...p, skillDraft.trim()])
                    }
                    setSkillDraft('')
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Deliverables */}
            <div className="space-y-2">
              <Label>Expected Deliverables</Label>
              <ul className="space-y-1.5">
                {deliverables.map((d) => (
                  <li key={d} className="flex items-center justify-between rounded-xl bg-sand/60 px-3 py-1.5 text-xs font-medium text-forest-900">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-lime-deep" />
                      {d}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeliverables((prev) => prev.filter((x) => x !== d))}
                      className="cursor-pointer text-forest-700/60 hover:text-clay"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <Input
                  placeholder="Add a deliverable..."
                  value={deliverableDraft}
                  onChange={(e) => setDeliverableDraft(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (deliverableDraft.trim()) setDeliverables((p) => [...p, deliverableDraft.trim()])
                    setDeliverableDraft('')
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Visual Budget & Timeline Chips + Custom Any-Digit Inputs ($10+) */}
            <div className="space-y-4 rounded-2xl border border-forest-900/10 bg-sand/40 p-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="inline-flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5" />
                    Your Budget ({formatCurrency(budgetMin, currency)} – {formatCurrency(budgetMax, currency)})
                  </Label>
                  <select
                    aria-label="Budget currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as typeof currency)}
                    className="h-8 rounded-full border border-forest-900/15 bg-white px-3 text-xs font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-lime"
                  >
                    {['USD', 'GHS', 'NGN', 'KES', 'ZAR', 'RWF', 'EGP', 'XOF'].map((cur) => (
                      <option key={cur} value={cur}>
                        {cur}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-forest-700/70">
                  Type your own numbers (starting from $10) or tap a quick range below.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="budget-min" className="text-[11px] text-forest-700/75">
                      Minimum ($)
                    </Label>
                    <Input
                      id="budget-min"
                      type="number"
                      min={10}
                      step={1}
                      value={budgetMin}
                      onChange={(e) => {
                        const val = Math.max(10, Number(e.target.value) || 10)
                        setBudgetMin(val)
                        if (budgetMax < val) setBudgetMax(val)
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="budget-max" className="text-[11px] text-forest-700/75">
                      Maximum ($)
                    </Label>
                    <Input
                      id="budget-max"
                      type="number"
                      min={10}
                      step={1}
                      value={budgetMax}
                      onChange={(e) => {
                        const val = Math.max(10, Number(e.target.value) || 10)
                        setBudgetMax(val)
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {BUDGET_PRESETS.map((b) => {
                    const active = budgetMin === b.min && budgetMax === b.max
                    return (
                      <button
                        key={b.label}
                        type="button"
                        onClick={() => {
                          setBudgetMin(b.min)
                          setBudgetMax(b.max)
                        }}
                        className={cn(
                          'cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                          active ? 'bg-forest-900 text-lime' : 'bg-white text-forest-900 hover:bg-white/80'
                        )}
                      >
                        {b.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  Timeline ({durationWeeks} weeks)
                </Label>
                <div className="flex flex-wrap items-center gap-2">
                  {WEEK_PRESETS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setDurationWeeks(w)}
                      className={cn(
                        'cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                        durationWeeks === w
                          ? 'pill-glass-3d text-lime'
                          : 'pill-white-glass-3d text-forest-900'
                      )}
                    >
                      {w} weeks
                    </button>
                  ))}
                  <Input
                    type="number"
                    min={1}
                    max={52}
                    aria-label="Custom weeks"
                    className="h-8 w-24 text-xs"
                    value={durationWeeks}
                    onChange={(e) => setDurationWeeks(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
              </div>
            </div>

            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={handlePublish}
              disabled={
                createProjectMutation.isPending ||
                publishingBatch ||
                !title.trim() ||
                (postAs === 'company' && !customCompanyName.trim())
              }
            >
              {createProjectMutation.isPending || publishingBatch
                ? 'Publishing...'
                : mode === 'ai' && selectedTrackIds.length > 1
                  ? `Approve & Publish ${selectedTrackIds.length} Separate Projects`
                  : 'Approve & Publish Project'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
        )}

        {/* Live Card Preview */}
        <div className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-forest-700/65">
            Live Preview (How Talent Sees It)
          </p>
          {mode === 'ai' && editableTracks.filter((t) => selectedTrackIds.includes(t.trackId)).length > 1 ? (
            <div className="space-y-4">
              {editableTracks
                .filter((t) => selectedTrackIds.includes(t.trackId))
                .map((track) => (
                  <ProjectCard
                    key={track.trackId}
                    project={{
                      ...previewProject,
                      id: `preview-${track.trackId}`,
                      category: track.category,
                      title: track.title || previewProject.title,
                      overview: track.overview,
                      services: track.services,
                      requiredSkills: track.requiredSkills,
                      deliverables: track.deliverables,
                      budgetMin: track.budgetMin,
                      budgetMax: track.budgetMax,
                      currency,
                      durationWeeks: track.durationWeeks,
                    }}
                  />
                ))}
            </div>
          ) : (
            <ProjectCard project={previewProject} />
          )}
        </div>
      </div>
      )}
    </div>
  )
}
