import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Compass,
  Eye,
  FileText,
  Layers,
  Loader2,
  Megaphone,
  MessageSquare,
  Mic,
  Paperclip,
  PenTool,
  Plus,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import {
  useAIChatMessage,
  useCreateProject,
} from '@/hooks/useQueries'
import {
  buildLoginRedirectState,
  clearPendingAiDraft,
  loadPendingAiDraft,
  savePendingAiDraft,
} from '@/lib/authRedirect'
import { cn, formatCurrency } from '@/lib/utils'
import { projectService } from '@/services/projectService'
import type { AIChatAttachment, AIChatMessage, AIProjectAnalysisResponse, Project, ProjectTrack, ServiceCategory } from '@/types'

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
]

const THINKING_PROMPTS = [
  {
    label: 'Modernize an Offline Business',
    hint: 'Reach customers online & organize daily work',
    text: 'I run a local business mostly offline and want to look more professional, attract new customers online, and track orders or daily records digitally.',
  },
  {
    label: 'Launch Something New',
    hint: 'Start from zero with clear first steps',
    text: 'I am launching a new venture from scratch and need help figuring out the brand identity, online presence, and launch assets I should build first.',
  },
  {
    label: 'Fix Slow Sales & Visibility',
    hint: 'Turn quality work into steady buyers',
    text: 'People like what we offer, but we are not getting consistent inquiries or repeat customers. Help me break down what to improve and who to hire.',
  },
  {
    label: 'Automate Manual Daily Work',
    hint: 'Replace messy spreadsheets or paper logs',
    text: 'My team spends too much time handling bookings, stock, or customer follow-ups manually and needs a simple digital tool or workflow.',
  },
]

const WELCOME_CHIPS = [
  'Hi, how does this work?',
  "I'm not sure what I need yet",
  'I want to grow my business',
]

function renderInlineMarkdown(line: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|`[^`]+`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let keyIdx = 0

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      const plain = line.slice(lastIndex, match.index).replace(/\*\*/g, '')
      nodes.push(plain)
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={keyIdx++} className="font-semibold text-forest-950">
          {token.slice(2, -2)}
        </strong>
      )
    } else if (token.startsWith('__') && token.endsWith('__')) {
      nodes.push(
        <strong key={keyIdx++} className="font-semibold text-forest-950">
          {token.slice(2, -2)}
        </strong>
      )
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={keyIdx++}>{token.slice(1, -1)}</em>)
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={keyIdx++} className="rounded bg-forest-900/8 px-1 py-0.5 text-[12px]">
          {token.slice(1, -1)}
        </code>
      )
    }
    lastIndex = pattern.lastIndex
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex).replace(/\*\*/g, ''))
  }
  return nodes
}

function FormattedChatText({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Array<
    | { kind: 'p'; content: string }
    | { kind: 'h'; content: string }
    | { kind: 'ul'; items: string[] }
    | { kind: 'ol'; items: string[] }
  > = []

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/)
    const bulletMatch = trimmed.match(/^(?:[*-]|•)\s+(.+)$/)
    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/)

    if (headingMatch) {
      blocks.push({ kind: 'h', content: headingMatch[1] })
    } else if (bulletMatch) {
      const last = blocks[blocks.length - 1]
      if (last && last.kind === 'ul') {
        last.items.push(bulletMatch[1])
      } else {
        blocks.push({ kind: 'ul', items: [bulletMatch[1]] })
      }
    } else if (orderedMatch) {
      const last = blocks[blocks.length - 1]
      if (last && last.kind === 'ol') {
        last.items.push(orderedMatch[1])
      } else {
        blocks.push({ kind: 'ol', items: [orderedMatch[1]] })
      }
    } else {
      blocks.push({ kind: 'p', content: trimmed })
    }
  }

  return (
    <div className="space-y-1.5">
      {blocks.map((block, idx) => {
        if (block.kind === 'h') {
          return (
            <p key={idx} className="font-semibold text-forest-950">
              {renderInlineMarkdown(block.content)}
            </p>
          )
        }
        if (block.kind === 'ul') {
          return (
            <ul key={idx} className="my-1 list-disc space-y-1 pl-4">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item)}</li>
              ))}
            </ul>
          )
        }
        if (block.kind === 'ol') {
          return (
            <ol key={idx} className="my-1 list-decimal space-y-1 pl-5">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item)}</li>
              ))}
            </ol>
          )
        }
        return <p key={idx}>{renderInlineMarkdown(block.content)}</p>
      })}
    </div>
  )
}

const BUDGET_PRESETS = [
  { label: '$100 - $250', min: 100, max: 250 },
  { label: '$250 - $500', min: 250, max: 500 },
  { label: '$500 - $1,000', min: 500, max: 1000 },
  { label: '$1,000+', min: 1000, max: 2000 },
]

const WEEK_PRESETS = [2, 3, 4, 6, 8]

export function AIProjectAssistantPage({ publicShell = false }: { publicShell?: boolean } = {}) {
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const chatMutation = useAIChatMessage()
  const createProjectMutation = useCreateProject()
  const [previewTimestamp] = useState(() => new Date().toISOString())

  const [mode, setMode] = useState<'visual' | 'ai'>('ai')
  const [mobileTab, setMobileTab] = useState<'chat' | 'briefs' | 'starters'>('chat')
  const [draftRestoredNotice, setDraftRestoredNotice] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)
  const [showTapTemplates, setShowTapTemplates] = useState(false)
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [expandedTrackIds, setExpandedTrackIds] = useState<string[]>([])
  const [listening, setListening] = useState(false)

  // Project Builder state
  const [category, setCategory] = useState<ServiceCategory>('Technology & Software')
  const [title, setTitle] = useState('')
  const [overview, setOverview] = useState('')
  const [services, setServices] = useState<string[]>([])
  const [serviceDraft, setServiceDraft] = useState('')
  const [skills, setSkills] = useState<string[]>([])
  const [skillDraft, setSkillDraft] = useState('')
  const [deliverables, setDeliverables] = useState<string[]>([])
  const [budgetMin, setBudgetMin] = useState(250)
  const [budgetMax, setBudgetMax] = useState(600)
  const [durationWeeks, setDurationWeeks] = useState(4)
  const [country, setCountry] = useState(user?.country || 'Ghana')
  const [currency, setCurrency] = useState<'USD' | 'GHS' | 'NGN' | 'KES' | 'ZAR' | 'RWF' | 'EGP' | 'XOF'>('USD')
  const [postAs, setPostAs] = useState<'personal' | 'company'>('personal')
  const [customCompanyName, setCustomCompanyName] = useState('')

  const resolvedBusinessHeader =
    postAs === 'company'
      ? customCompanyName.trim() || 'Your Company Name'
      : user?.fullName || 'Your Name'

  const recognitionRef = useRef<{ stop: () => void } | null>(null)
  const chatInputRef = useRef<HTMLInputElement>(null)
  const attachmentInputRef = useRef<HTMLInputElement>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const [interimVoice, setInterimVoice] = useState('')
  const [editableTracks, setEditableTracks] = useState<ProjectTrack[]>([])
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([])
  const [publishingBatch, setPublishingBatch] = useState(false)

  // AI Consultant state
  const [description, setDescription] = useState('')
  const [chatMessages, setChatMessages] = useState<AIChatMessage[]>([])
  const [pendingAttachment, setPendingAttachment] = useState<AIChatAttachment | null>(null)
  const [attachmentError, setAttachmentError] = useState<string | null>(null)
  const [analysis, setAnalysis] = useState<AIProjectAnalysisResponse | null>(null)
  const [publishedSuccess, setPublishedSuccess] = useState(false)

  const firstName = user?.fullName?.split(' ')[0] || 'there'

  useEffect(() => {
    const saved = loadPendingAiDraft()
    if (!saved) return
    clearPendingAiDraft()
    setMode(saved.mode)
    setCategory(saved.category)
    setTitle(saved.title)
    setOverview(saved.overview)
    setServices(saved.services)
    setSkills(saved.skills)
    setDeliverables(saved.deliverables)
    setBudgetMin(saved.budgetMin)
    setBudgetMax(saved.budgetMax)
    setDurationWeeks(saved.durationWeeks)
    setCountry(saved.country)
    setCurrency(saved.currency)
    setPostAs(saved.postAs)
    setCustomCompanyName(saved.customCompanyName)
    setEditableTracks(saved.editableTracks)
    setSelectedTrackIds(saved.selectedTrackIds)
    setChatMessages(saved.chatMessages)
    setDescription(saved.description)
    setDraftRestoredNotice(true)
  }, [])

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

  const handleNewChat = () => {
    setMode('ai')
    setAnalysis(null)
    setChatMessages([])
    setDescription('')
    setPendingAttachment(null)
    setAttachmentError(null)
    setEditableTracks([])
    setSelectedTrackIds([])
    setExpandedTrackIds([])
    setPublishedSuccess(false)
    setShowTapTemplates(false)
  }

  const handleAttachmentSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setAttachmentError(null)
    const allowed: Array<AIChatAttachment['mimeType']> = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ]
    if (!allowed.includes(file.type as AIChatAttachment['mimeType'])) {
      setAttachmentError('Please attach a JPG, PNG, WEBP image or a PDF file.')
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setAttachmentError('Attachment must be 4 MB or smaller.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      const dataUrl = reader.result
      const base64 = dataUrl.includes(',') ? dataUrl.split(',', 2)[1] : dataUrl
      setPendingAttachment({
        filename: file.name,
        mimeType: file.type as AIChatAttachment['mimeType'],
        dataBase64: base64,
        previewUrl: file.type.startsWith('image/') ? dataUrl : undefined,
      })
    }
    reader.readAsDataURL(file)
  }

  const handleSwitchToScratch = () => {
    setMode('visual')
    setShowTapTemplates(false)
  }

  const applyTemplate = (tpl: QuickTemplate) => {
    setCategory(tpl.category)
    setTitle(tpl.title)
    setOverview(tpl.overview)
    setServices(tpl.services)
    setSkills(tpl.skills)
    setDeliverables(tpl.deliverables)
    setBudgetMin(tpl.budgetMin)
    setBudgetMax(tpl.budgetMax)
    setDurationWeeks(tpl.durationWeeks)
    setMode('visual')
    setShowTapTemplates(false)
  }

  const applyBriefToBuilder = (result: AIProjectAnalysisResponse) => {
    setAnalysis(result)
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
  }

  const handleSendMessage = async (overrideText?: string, e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const rawText = (overrideText ?? description).trim()
    const attached = overrideText ? null : pendingAttachment
    const text =
      rawText ||
      (attached ? `Please review this attached reference (${attached.filename}) and help me scope a job brief for it.` : '')
    if (!text || chatMutation.isPending) return

    setPublishedSuccess(false)
    setAttachmentError(null)
    setMode('ai')
    setShowTapTemplates(false)
    setDescription('')
    if (attached) setPendingAttachment(null)

    const userMsg: AIChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: text,
      attachmentName: attached?.filename,
      attachmentPreviewUrl: attached?.previewUrl,
      createdAt: new Date().toISOString(),
    }
    const historyForApi = chatMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }))
    setChatMessages((prev) => [...prev, userMsg])
    window.requestAnimationFrame(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })

    const res = await chatMutation.mutateAsync({
      message: text,
      history: historyForApi,
      country,
      currency,
      currentAnalysisId: analysis?.analysisId,
      currentTracks: editableTracks.map((t) => ({
        ...t,
        included: selectedTrackIds.includes(t.trackId),
      })),
      attachment: attached ?? undefined,
    })

    const assistantMsg: AIChatMessage = {
      id: `ast-${Date.now()}`,
      role: 'assistant',
      content: res.reply,
      intent: res.intent,
      suggestedReplies: res.suggestedReplies,
      hasBriefUpdate: Boolean(res.brief),
      createdAt: new Date().toISOString(),
    }
    setChatMessages((prev) => [...prev, assistantMsg])
    if (res.brief) {
      applyBriefToBuilder(res.brief)
    }
    window.requestAnimationFrame(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }

  const handlePublish = async () => {
    setPublishError(null)
    if (!title.trim() && editableTracks.length === 0) {
      setPublishError('Draft a job brief or describe what you need before publishing.')
      return
    }
    if (postAs === 'company' && !customCompanyName.trim()) {
      setPublishError('Enter your company name before publishing as a company.')
      return
    }
    if (!isAuthenticated) {
      savePendingAiDraft({
        mode,
        category,
        title,
        overview,
        services,
        skills,
        deliverables,
        budgetMin,
        budgetMax,
        durationWeeks,
        country,
        currency,
        postAs,
        customCompanyName,
        editableTracks,
        selectedTrackIds,
        chatMessages,
        description,
      })
      navigate('/login', {
        state: buildLoginRedirectState(
          '/client/ai-assistant',
          'Sign in or create a Business account to publish your job brief. Your draft has been saved.',
          'client'
        ),
      })
      return
    }
    if (user && user.role !== 'client' && (user.role as string) !== 'admin') {
      setPublishError(
        'Only Business accounts can publish jobs. Sign in with a Business account to post this brief.'
      )
      return
    }

    const activeTracks = editableTracks.filter((t) => selectedTrackIds.includes(t.trackId))
    if (mode === 'ai' && activeTracks.length >= 1) {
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
        setDraftRestoredNotice(false)
      } catch (err) {
        setPublishError(err instanceof Error ? err.message : 'Could not publish your jobs. Please try again.')
      } finally {
        setPublishingBatch(false)
      }
      return
    }

    try {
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
      setDraftRestoredNotice(false)
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Could not publish your job. Please try again.')
    }
  }

  const singleTrackPreview =
    mode === 'ai' && editableTracks.length === 1 ? editableTracks[0] : null

  const previewProject: Project = {
    id: 'preview',
    clientId: user?.id || 'usr-mensah',
    clientName: user?.fullName || 'Your Name',
    clientBusiness: resolvedBusinessHeader,
    clientAvatarUrl: user?.avatarUrl,
    title: singleTrackPreview?.title || title || 'Your Project Title',
    overview:
      singleTrackPreview?.overview ||
      overview ||
      'Describe what you need and contributors see a clear summary here.',
    businessContext: '',
    problemStatement: '',
    category: singleTrackPreview?.category || category,
    services: singleTrackPreview?.services || services,
    requiredSkills:
      singleTrackPreview?.requiredSkills?.length
        ? singleTrackPreview.requiredSkills
        : skills.length
          ? skills
          : ['Custom Skills'],
    deliverables: singleTrackPreview?.deliverables || deliverables,
    budgetMin: singleTrackPreview?.budgetMin ?? budgetMin,
    budgetMax: singleTrackPreview?.budgetMax ?? budgetMax,
    currency,
    durationWeeks: singleTrackPreview?.durationWeeks ?? durationWeeks,
    location: `${user?.city || 'Accra'}, ${country}`,
    status: 'open',
    applicantCount: 0,
    createdAt: previewTimestamp,
    aiGenerated: mode === 'ai' && Boolean(analysis),
  }

  return (
    <div
      className={cn(
        'pb-6 sm:pb-10',
        publicShell && 'mx-auto max-w-[1360px] px-2.5 pt-20 pb-8 sm:px-6 sm:pt-28 sm:pb-16'
      )}
    >
      {/* Mobile-only App Segmented Tab Bar */}
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-full border border-forest-900/10 bg-white p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('chat')}
          className={cn(
            'cursor-pointer rounded-full py-2 text-xs font-semibold transition',
            mobileTab === 'chat' ? 'bg-forest-900 text-lime' : 'text-forest-800'
          )}
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('briefs')}
          className={cn(
            'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition',
            mobileTab === 'briefs' ? 'bg-forest-900 text-lime' : 'text-forest-800'
          )}
        >
          <span>Job Cards</span>
          {(editableTracks.length > 0 || title.trim()) && (
            <span
              className={cn(
                'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold',
                mobileTab === 'briefs' ? 'bg-lime text-forest-950' : 'bg-forest-900 text-lime'
              )}
            >
              {editableTracks.length || 1}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('starters')}
          className={cn(
            'cursor-pointer rounded-full py-2 text-xs font-semibold transition',
            mobileTab === 'starters' ? 'bg-forest-900 text-lime' : 'text-forest-800'
          )}
        >
          Ideas
        </button>
      </div>

      {/* Clean Two-Pane AI Workspace Frame */}
      <div className="overflow-hidden rounded-[24px] border border-forest-900/10 bg-[#f3f2ee] p-2.5 sm:rounded-[32px] sm:p-5">
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[54px_300px_1fr] xl:grid-cols-[56px_320px_1fr]">
          {/* 1. LEFT SLIM ICON RAIL */}
          <aside className="hidden flex-col items-center justify-between py-2 lg:flex">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-forest-900/10 bg-white text-forest-800 transition hover:bg-sand"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <div className="flex flex-col items-center gap-2 rounded-full border border-forest-900/8 bg-white/85 p-1.5">
              <button
                type="button"
                onClick={handleNewChat}
                title="Start a new brief"
                aria-label="Start a new brief"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-forest-700 transition hover:bg-sand"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMode('ai')}
                title="AI Job Specialist Chat"
                aria-label="AI Job Specialist Chat"
                className={cn(
                  'flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition',
                  mode === 'ai' ? 'bg-forest-900 text-lime' : 'text-forest-700 hover:bg-sand'
                )}
              >
                <MessageSquare className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleSwitchToScratch}
                title="Write brief from scratch"
                aria-label="Write brief from scratch"
                className={cn(
                  'flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition',
                  mode === 'visual' ? 'bg-forest-900 text-lime' : 'text-forest-700 hover:bg-sand'
                )}
              >
                <FileText className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-10 w-10 rounded-full border border-forest-900/10 object-cover object-top"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-900 font-display text-xs font-bold text-lime">
                  {(user?.fullName || 'P2').slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
          </aside>

          {/* 2. MIDDLE COLUMN: GENERATED JOB BRIEFS / SPLIT BRANCHES */}
          <aside
            className={cn(
              'order-2 min-w-0 flex-col gap-4 lg:order-none lg:flex',
              mobileTab === 'chat' ? 'hidden' : 'flex'
            )}
          >
            <div className="flex items-center justify-between px-1 pt-1">
              <div>
                <h2 className="font-display text-xl font-bold text-forest-950">
                  {mobileTab === 'starters' ? 'Ideas & Currency' : 'Your Job Briefs'}
                </h2>
                <p className="text-[11px] text-forest-700/70">
                  Separate specialist jobs &amp; budgets
                </p>
              </div>
              <select
                aria-label="Budget currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as typeof currency)}
                className="h-8 rounded-full border border-forest-900/10 bg-white px-3 text-xs font-semibold text-forest-900 focus:outline-none"
              >
                {['USD', 'GHS', 'NGN', 'KES', 'ZAR', 'RWF', 'EGP', 'XOF'].map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </div>

            {/* Generated Specialist Branches */}
            <div className={cn(mobileTab === 'starters' && 'hidden lg:block')}>
              <p className="mb-2 px-1 text-xs font-semibold text-forest-700/70">
                {editableTracks.length === 1
                  ? '1 Focused Specialist Job'
                  : editableTracks.length > 1
                    ? `Split into ${editableTracks.length} Specialist Jobs`
                    : title.trim()
                      ? 'Current Draft'
                      : 'Draft Status'}
              </p>

              {editableTracks.length > 0 ? (
                <div className="space-y-3">
                  {editableTracks.map((track) => {
                    const included = selectedTrackIds.includes(track.trackId)
                    return (
                      <div
                        key={track.trackId}
                        className={cn(
                          'rounded-[24px] border bg-white p-3.5 transition',
                          included ? 'border-forest-900/15' : 'border-forest-900/5 opacity-60'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sand text-forest-900">
                              <Layers className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-forest-950">
                                {track.category}
                              </p>
                              <p className="text-[10px] text-forest-700/60">
                                {track.durationWeeks} weeks timeline
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedTrackIds((prev) =>
                                included ? prev.filter((id) => id !== track.trackId) : [...prev, track.trackId]
                              )
                            }
                            className={cn(
                              'shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition',
                              included
                                ? 'bg-forest-900 text-lime'
                                : 'border border-forest-900/15 bg-white text-forest-700'
                            )}
                          >
                            {included ? 'Included' : 'Skipped'}
                          </button>
                        </div>

                        <div className="mt-3 space-y-2">
                          <div>
                            <label className="mb-1 block text-[10px] font-medium text-forest-700/70">
                              Job Title (editable)
                            </label>
                            <Input
                              value={track.title}
                              onChange={(e) =>
                                setEditableTracks((prev) =>
                                  prev.map((item) =>
                                    item.trackId === track.trackId ? { ...item, title: e.target.value } : item
                                  )
                                )
                              }
                              className="h-8 rounded-xl border-forest-900/10 bg-sand/40 px-2.5 text-xs font-semibold text-forest-950"
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="mb-1 block text-[10px] font-medium text-forest-700/70">
                                Min ({currency})
                              </label>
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
                                className="h-8 rounded-xl border-forest-900/10 bg-sand/40 px-2 text-xs font-semibold"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] font-medium text-forest-700/70">
                                Max ({currency})
                              </label>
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
                                className="h-8 rounded-xl border-forest-900/10 bg-sand/40 px-2 text-xs font-semibold"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] font-medium text-forest-700/70">
                                Weeks
                              </label>
                              <Input
                                type="number"
                                min={1}
                                max={52}
                                value={track.durationWeeks}
                                onChange={(e) =>
                                  setEditableTracks((prev) =>
                                    prev.map((item) =>
                                      item.trackId === track.trackId
                                        ? { ...item, durationWeeks: Math.max(1, Number(e.target.value) || 1) }
                                        : item
                                    )
                                  )
                                }
                                className="h-8 rounded-xl border-forest-900/10 bg-sand/40 px-2 text-xs font-semibold"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 rounded-2xl bg-lime/25 px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-semibold text-forest-950">
                              {formatCurrency(track.budgetMin, currency)} - {formatCurrency(track.budgetMax, currency)}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTrackIds((prev) =>
                                  prev.includes(track.trackId)
                                    ? prev.filter((id) => id !== track.trackId)
                                    : [...prev, track.trackId]
                                )
                              }
                              className="inline-flex cursor-pointer items-center gap-0.5 text-[10px] font-semibold text-forest-900"
                            >
                              Details
                              {expandedTrackIds.includes(track.trackId) ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[10px] text-forest-800/75">
                            {track.services.join(', ')}
                          </p>
                        </div>

                        {expandedTrackIds.includes(track.trackId) && (
                          <div className="mt-2.5 space-y-2 border-t border-forest-900/10 pt-2.5 text-[11px] text-forest-800">
                            {track.overview && (
                              <p className="leading-relaxed text-forest-700">{track.overview}</p>
                            )}
                            {track.deliverables.length > 0 && (
                              <div>
                                <p className="font-semibold text-forest-950">Deliverables</p>
                                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-forest-700">
                                  {track.deliverables.map((d) => (
                                    <li key={d}>{d}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {track.requiredSkills.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {track.requiredSkills.map((sk) => (
                                  <span
                                    key={sk}
                                    className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-medium text-forest-900"
                                  >
                                    {sk}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : title.trim() ? (
                <div className="rounded-[24px] border border-forest-900/8 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sand text-forest-900">
                        <Compass className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-forest-950">{title}</p>
                        <p className="text-[10px] text-forest-700/60">
                          {country} · {durationWeeks} weeks
                        </p>
                      </div>
                    </div>
                  </div>

                  {overview.trim() && (
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-forest-700/80">
                      {overview}
                    </p>
                  )}

                  <div className="mt-3 rounded-2xl bg-lime/25 px-3 py-2.5">
                    <p className="text-xs font-semibold text-forest-950">
                      Budget: {formatCurrency(budgetMin, currency)} - {formatCurrency(budgetMax, currency)}
                    </p>
                    <p className="text-[10px] text-forest-800/75">
                      Escrow protected · Click Preview Job Card below to inspect
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-[24px] border border-dashed border-forest-900/15 bg-white/75 p-4">
                  <p className="text-xs font-semibold text-forest-950">No jobs drafted yet</p>
                  <p className="mt-1 text-xs leading-relaxed text-forest-700/75">
                    Describe what your business needs on the right. If your goal needs multiple crafts (such as a Website and a Logo), we split them into separate specialist jobs here so you can price each one.
                  </p>
                </div>
              )}
            </div>

            {/* Broad Cross-Industry Thinking Starters */}
            <div className={cn(mobileTab === 'briefs' && 'hidden lg:block')}>
              <p className="mb-2 px-1 text-xs font-semibold text-forest-700/70">
                Ways to Frame Your Goal
              </p>
              <div className="rounded-[24px] border border-forest-900/8 bg-white p-3.5">
                <div className="mb-2.5 flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sand text-forest-900">
                    <Briefcase className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-forest-950">Thinking Starters</p>
                    <p className="text-[10px] text-forest-700/60">
                      Broad patterns for any industry. Tap one to adapt it to yours.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {THINKING_PROMPTS.map((story) => (
                    <button
                      key={story.label}
                      type="button"
                      onClick={() => {
                        setMode('ai')
                        setMobileTab('chat')
                        setDescription(story.text)
                        window.requestAnimationFrame(() => chatInputRef.current?.focus())
                      }}
                      className="w-full cursor-pointer rounded-2xl border border-forest-900/8 bg-sand/45 p-2.5 text-left transition hover:bg-sand"
                    >
                      <p className="text-[11px] font-semibold text-forest-950">{story.label}</p>
                      <p className="mt-0.5 text-[10.5px] font-medium text-forest-700/75">
                        {story.hint}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* 3. RIGHT MAIN WORKSPACE CARD */}
          <main
            className={cn(
              'order-1 min-h-[calc(100dvh-14rem)] min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border border-forest-900/10 bg-white p-3.5 sm:rounded-[28px] sm:p-7 lg:order-none lg:flex lg:min-h-[680px]',
              mobileTab === 'chat' ? 'flex' : 'hidden'
            )}
          >
            {/* Top Bar */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-forest-900/8 pb-3 sm:gap-3 sm:pb-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1 text-[11px] font-semibold text-forest-900">
                    <Compass className="h-3.5 w-3.5" />
                    {country}
                  </span>
                </div>

                <h1 className="font-display text-lg font-semibold text-forest-950 sm:text-xl">
                  {mode === 'visual' ? 'Write Brief from Scratch' : 'New Job Brief'}
                </h1>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => (mode === 'ai' ? handleSwitchToScratch() : setMode('ai'))}
                    className="cursor-pointer rounded-full border border-forest-900/10 bg-sand/50 px-3 py-1.5 text-[11px] font-semibold text-forest-900 transition hover:bg-sand"
                  >
                    {mode === 'ai' ? 'Write from Scratch' : 'Use AI Chat'}
                  </button>
                  <button
                    type="button"
                    onClick={handleNewChat}
                    title="Reset workspace"
                    aria-label="Reset workspace"
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-forest-900/10 bg-white px-2.5 text-[11px] font-semibold text-forest-700 transition hover:bg-sand"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>
              </div>

              {/* Alerts */}
              {publishedSuccess && (
                <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-lime/60 bg-lime/20 p-4 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-900 text-lime">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-semibold text-forest-900">
                        Job Published to Marketplace!
                      </p>
                      <p className="text-xs text-forest-800/75">
                        Specialists across Africa can now review your brief and apply.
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

              {draftRestoredNotice && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-forest-900/15 bg-sand px-4 py-3 text-xs font-medium text-forest-900">
                  <span>Your saved job brief draft has been restored. Review and publish whenever you are ready.</span>
                  <button
                    type="button"
                    aria-label="Dismiss restored notice"
                    onClick={() => setDraftRestoredNotice(false)}
                    className="shrink-0 cursor-pointer text-forest-700 hover:text-forest-950"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {publishError && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-clay/30 bg-clay/10 px-4 py-3 text-xs font-medium text-clay">
                  <span>{publishError}</span>
                  <button
                    type="button"
                    aria-label="Dismiss error"
                    onClick={() => setPublishError(null)}
                    className="shrink-0 cursor-pointer text-clay hover:text-forest-950"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Conversational Body */}
              <div className="mt-6 space-y-5">
                {/* Greeting Header */}
                <div className="flex items-center gap-3.5">
                  {user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName}
                      className="h-12 w-12 rounded-full border border-forest-900/10 object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-900 font-display text-sm font-bold text-lime">
                      {(user?.fullName || 'P2').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-forest-700/75">Hi, {firstName}!</p>
                    <p className="font-display text-xl font-bold text-forest-950">
                      {mode === 'visual'
                        ? 'Write your job brief directly.'
                        : 'What can I help your business build?'}
                    </p>
                  </div>
                </div>

                {/* Tap & Build Templates Drawer */}
                {showTapTemplates && (
                  <div className="rounded-2xl border border-forest-900/10 bg-sand/45 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-semibold text-forest-950">
                        Tap a starter category to pre-fill
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowTapTemplates(false)}
                        className="cursor-pointer text-xs text-forest-700 hover:text-forest-950"
                      >
                        Close
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {VISUAL_TEMPLATES.map((tpl) => {
                        const Icon = tpl.icon
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => applyTemplate(tpl)}
                            className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-forest-900/10 bg-white p-3 text-left transition hover:border-forest-900/30"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sand text-forest-900">
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-forest-950">{tpl.label}</p>
                              <p className="text-[11px] text-forest-700/70">{tpl.subtitle}</p>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* MODE: WRITE FROM SCRATCH */}
                {mode === 'visual' && (
                  <div className="space-y-4 rounded-2xl border border-forest-900/10 bg-sand/30 p-4 sm:p-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="scratch-title">Job Title</Label>
                        <Input
                          id="scratch-title"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g. Inventory & Online Ordering Website"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="market-country">Market Country</Label>
                        <Input
                          id="market-country"
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                        />
                      </div>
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

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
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
                            placeholder="Add service..."
                            value={serviceDraft}
                            onChange={(e) => setServiceDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && serviceDraft.trim()) {
                                e.preventDefault()
                                if (!services.includes(serviceDraft.trim())) {
                                  setServices((p) => [...p, serviceDraft.trim()])
                                }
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

                      <div className="space-y-1.5">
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
                            placeholder="Add skill..."
                            value={skillDraft}
                            onChange={(e) => setSkillDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && skillDraft.trim()) {
                                e.preventDefault()
                                if (!skills.includes(skillDraft.trim())) {
                                  setSkills((p) => [...p, skillDraft.trim()])
                                }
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
                    </div>

                    {/* Budget & Timeline */}
                    <div className="grid gap-4 rounded-2xl border border-forest-900/10 bg-white p-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="inline-flex items-center gap-1.5">
                          <Wallet className="h-3.5 w-3.5" />
                          Budget ({formatCurrency(budgetMin, currency)} - {formatCurrency(budgetMax, currency)})
                        </Label>
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            type="number"
                            min={10}
                            value={budgetMin}
                            onChange={(e) => {
                              const val = Math.max(10, Number(e.target.value) || 10)
                              setBudgetMin(val)
                              if (budgetMax < val) setBudgetMax(val)
                            }}
                          />
                          <Input
                            type="number"
                            min={10}
                            value={budgetMax}
                            onChange={(e) => setBudgetMax(Math.max(10, Number(e.target.value) || 10))}
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {BUDGET_PRESETS.map((b) => (
                            <button
                              key={b.label}
                              type="button"
                              onClick={() => {
                                setBudgetMin(b.min)
                                setBudgetMax(b.max)
                              }}
                              className={cn(
                                'cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold',
                                budgetMin === b.min && budgetMax === b.max
                                  ? 'bg-forest-900 text-lime'
                                  : 'bg-sand text-forest-900'
                              )}
                            >
                              {b.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          Timeline ({durationWeeks} weeks)
                        </Label>
                        <div className="flex flex-wrap gap-1.5">
                          {WEEK_PRESETS.map((w) => (
                            <button
                              key={w}
                              type="button"
                              onClick={() => setDurationWeeks(w)}
                              className={cn(
                                'cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold',
                                durationWeeks === w
                                  ? 'bg-forest-900 text-lime'
                                  : 'bg-sand text-forest-900'
                              )}
                            >
                              {w}w
                            </button>
                          ))}
                          <Input
                            type="number"
                            min={1}
                            max={52}
                            className="h-7 w-20 text-xs"
                            value={durationWeeks}
                            onChange={(e) => setDurationWeeks(Math.max(1, Number(e.target.value) || 1))}
                          />
                        </div>

                        <div className="pt-2">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setPostAs('personal')}
                              className={cn(
                                'cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold',
                                postAs === 'personal' ? 'bg-forest-900 text-lime' : 'bg-sand text-forest-900'
                              )}
                            >
                              Self
                            </button>
                            <button
                              type="button"
                              onClick={() => setPostAs('company')}
                              className={cn(
                                'cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold',
                                postAs === 'company' ? 'bg-forest-900 text-lime' : 'bg-sand text-forest-900'
                              )}
                            >
                              Company
                            </button>
                          </div>
                          {postAs === 'company' && (
                            <Input
                              className="mt-2 h-8 text-xs"
                              placeholder="Company name..."
                              value={customCompanyName}
                              onChange={(e) => setCustomCompanyName(e.target.value)}
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        onClick={handlePublish}
                        disabled={
                          createProjectMutation.isPending ||
                          publishingBatch ||
                          !title.trim() ||
                          (postAs === 'company' && !customCompanyName.trim())
                        }
                      >
                        {createProjectMutation.isPending ? 'Publishing...' : 'Publish Job'}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* MODE: AI CHAT WORKSPACE (Pure Conversation + Compact Publish Strip) */}
                {mode === 'ai' && (
                  <div className="space-y-4">
                    {/* Interactive Conversation Thread */}
                    <div className="min-h-[300px] max-h-[460px] space-y-3 overflow-y-auto pr-1">
                      {chatMessages.length === 0 ? (
                        <div className="rounded-2xl border border-forest-900/10 bg-[#f6f5f1] p-4">
                          <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-forest-700/70">
                            Work &amp; Business Specialist
                          </span>
                          <p className="text-sm leading-relaxed text-forest-950">
                            Say hi, attach a reference flyer, sketch, or PDF, ask a work or business question, or describe any task you want scoped. I will ask quick follow-up questions here and update your job cards live on the left.
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {WELCOME_CHIPS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => handleSendMessage(chip)}
                                className="cursor-pointer rounded-full border border-forest-900/15 bg-white px-3 py-1.5 text-xs font-medium text-forest-900 transition hover:border-forest-900/35 hover:bg-sand"
                              >
                                {chip}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        chatMessages.map((msg, idx) => {
                          const isLatestAssistant =
                            msg.role === 'assistant' && idx === chatMessages.length - 1
                          return (
                            <div
                              key={msg.id}
                              className={cn(
                                'flex flex-col gap-2',
                                msg.role === 'user' ? 'items-end' : 'items-start'
                              )}
                            >
                              <div
                                className={cn(
                                  'max-w-[88%] break-words rounded-2xl px-4 py-3 text-sm leading-relaxed',
                                  msg.role === 'user'
                                    ? 'bg-forest-900 text-white'
                                    : 'border border-forest-900/10 bg-[#f6f5f1] text-forest-950'
                                )}
                              >
                                {msg.role === 'assistant' && (
                                  <div className="mb-1 flex items-center gap-2">
                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/70">
                                      Work &amp; Business Specialist
                                    </span>
                                    {msg.hasBriefUpdate && (
                                      <span className="rounded-full bg-lime px-2 py-0.5 text-[9.5px] font-bold text-forest-950">
                                        Brief Updated
                                      </span>
                                    )}
                                  </div>
                                )}
                                {msg.attachmentPreviewUrl && (
                                  <img
                                    src={msg.attachmentPreviewUrl}
                                    alt={msg.attachmentName || 'Attachment'}
                                    className="mb-2 max-h-40 rounded-xl border border-white/20 object-cover"
                                  />
                                )}
                                {msg.attachmentName && !msg.attachmentPreviewUrl && (
                                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs">
                                    <FileText className="h-3.5 w-3.5" />
                                    <span>{msg.attachmentName}</span>
                                  </div>
                                )}
                                {msg.role === 'assistant' ? (
                                  <FormattedChatText text={msg.content} />
                                ) : (
                                  <span className="whitespace-pre-line">{msg.content}</span>
                                )}
                              </div>

                              {isLatestAssistant &&
                                !chatMutation.isPending &&
                                msg.suggestedReplies &&
                                msg.suggestedReplies.length > 0 && (
                                  <div className="flex flex-wrap gap-2">
                                    {msg.suggestedReplies.map((reply) => (
                                      <button
                                        key={reply}
                                        type="button"
                                        onClick={() => handleSendMessage(reply)}
                                        className="cursor-pointer rounded-full border border-forest-900/15 bg-white px-3 py-1 text-[11.5px] font-medium text-forest-900 transition hover:border-forest-900/35 hover:bg-sand"
                                      >
                                        {reply}
                                      </button>
                                    ))}
                                  </div>
                                )}
                            </div>
                          )
                        })
                      )}

                      {chatMutation.isPending && (
                        <div className="flex items-start">
                          <div className="flex items-center gap-2.5 rounded-2xl border border-forest-900/10 bg-[#f6f5f1] px-4 py-3 text-xs font-medium text-forest-800">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Thinking...</span>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Mobile Jump-to-Briefs Banner */}
                    {editableTracks.length > 0 && !chatMutation.isPending && (
                      <button
                        type="button"
                        onClick={() => setMobileTab('briefs')}
                        className="flex w-full cursor-pointer items-center justify-between rounded-2xl bg-forest-900 px-4 py-2.5 text-left text-xs font-semibold text-lime lg:hidden"
                      >
                        <span>
                          {editableTracks.length} Specialist Job Card{editableTracks.length > 1 ? 's' : ''} ready
                        </span>
                        <span className="inline-flex items-center gap-1">
                          Review &amp; Price <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    )}

                    {/* Compact Publish Strip when Job Cards are ready */}
                    {editableTracks.length > 0 && !chatMutation.isPending && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-900/10 bg-[#faf9f6] px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-900">
                            <ShieldCheck className="h-4 w-4 text-forest-700" />
                            30% / 40% / 30% Escrow
                          </span>
                          <span className="h-3.5 w-px bg-forest-900/15" />
                          <button
                            type="button"
                            onClick={() => setPostAs('personal')}
                            className={cn(
                              'cursor-pointer rounded-full px-3 py-1 text-xs font-semibold',
                              postAs === 'personal'
                                ? 'bg-forest-900 text-lime'
                                : 'border border-forest-900/10 bg-white text-forest-900'
                            )}
                          >
                            Self
                          </button>
                          <button
                            type="button"
                            onClick={() => setPostAs('company')}
                            className={cn(
                              'cursor-pointer rounded-full px-3 py-1 text-xs font-semibold',
                              postAs === 'company'
                                ? 'bg-forest-900 text-lime'
                                : 'border border-forest-900/10 bg-white text-forest-900'
                            )}
                          >
                            Company
                          </button>
                          {postAs === 'company' && (
                            <Input
                              className="h-8 w-40 text-xs"
                              placeholder="Company name..."
                              value={customCompanyName}
                              onChange={(e) => setCustomCompanyName(e.target.value)}
                            />
                          )}
                        </div>

                        <Button
                          type="button"
                          onClick={handlePublish}
                          disabled={
                            createProjectMutation.isPending ||
                            publishingBatch ||
                            selectedTrackIds.length === 0 ||
                            (postAs === 'company' && !customCompanyName.trim())
                          }
                        >
                          {createProjectMutation.isPending || publishingBatch
                            ? 'Publishing...'
                            : selectedTrackIds.length > 1
                              ? `Publish ${selectedTrackIds.length} Jobs`
                              : 'Publish Job'}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    )}

                    {/* Voice Listening Banner lives above composer to prevent chat shifts */}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom 4 Action Cards + Rounded Chat Input Bar */}
            <div className="mt-4 min-w-0 space-y-2.5 pt-3 sm:mt-6 sm:space-y-3 sm:pt-4">
              <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-0.5 sm:grid sm:grid-cols-4 sm:gap-2.5 sm:overflow-visible">
                <button
                  type="button"
                  onClick={() => setShowTapTemplates((p) => !p)}
                  className={cn(
                    'flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-left transition sm:flex-col sm:items-start sm:justify-between sm:rounded-2xl sm:p-3',
                    showTapTemplates
                      ? 'border-forest-900 bg-forest-900 text-white'
                      : 'border-forest-900/10 bg-[#f6f5f1] text-forest-900 hover:bg-sand'
                  )}
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-forest-900 sm:h-8 sm:w-8 sm:rounded-xl">
                    <Briefcase className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <div className="sm:mt-2.5">
                    <span className="block whitespace-nowrap text-xs font-semibold">Tap &amp; Build</span>
                    <span
                      className={cn(
                        'hidden text-[10px] sm:block',
                        showTapTemplates ? 'text-white/75' : 'text-forest-700/70'
                      )}
                    >
                      Pick ready templates
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleSwitchToScratch}
                  className={cn(
                    'flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-left transition sm:flex-col sm:items-start sm:justify-between sm:rounded-2xl sm:p-3',
                    mode === 'visual'
                      ? 'border-forest-900 bg-forest-900 text-white'
                      : 'border-forest-900/10 bg-[#f6f5f1] text-forest-900 hover:bg-sand'
                  )}
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-forest-900 sm:h-8 sm:w-8 sm:rounded-xl">
                    <PenTool className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <div className="sm:mt-2.5">
                    <span className="block whitespace-nowrap text-xs font-semibold">Write from Scratch</span>
                    <span
                      className={cn(
                        'hidden text-[10px] sm:block',
                        mode === 'visual' ? 'text-white/75' : 'text-forest-700/70'
                      )}
                    >
                      Type your own brief
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleVoicePitch}
                  className={cn(
                    'flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-left transition sm:flex-col sm:items-start sm:justify-between sm:rounded-2xl sm:p-3',
                    listening
                      ? 'border-forest-900 bg-forest-900 text-lime'
                      : 'border-forest-900/10 bg-[#f6f5f1] text-forest-900 hover:bg-sand'
                  )}
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-forest-900 sm:h-8 sm:w-8 sm:rounded-xl">
                    <Mic className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <div className="sm:mt-2.5">
                    <span className="block whitespace-nowrap text-xs font-semibold">
                      {listening ? 'Stop Voice' : 'Audio Pitch'}
                    </span>
                    <span
                      className={cn(
                        'hidden text-[10px] sm:block',
                        listening ? 'text-lime/80' : 'text-forest-700/70'
                      )}
                    >
                      {listening ? 'Recording speech...' : 'Speak instead of typing'}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!title.trim() && editableTracks.length === 0}
                  onClick={() => setShowPreviewModal(true)}
                  className="flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-forest-900/10 bg-[#f6f5f1] px-3 py-2 text-left text-forest-900 transition hover:bg-sand disabled:cursor-not-allowed disabled:opacity-50 sm:flex-col sm:items-start sm:justify-between sm:rounded-2xl sm:p-3"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-forest-900 sm:h-8 sm:w-8 sm:rounded-xl">
                    <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <div className="sm:mt-2.5">
                    <span className="block whitespace-nowrap text-xs font-semibold">Preview Card</span>
                    <span className="hidden text-[10px] text-forest-700/70 sm:block">
                      {title.trim() || editableTracks.length > 0
                        ? 'See what talent sees'
                        : 'Draft a brief first'}
                    </span>
                  </div>
                </button>
              </div>

              {/* Pending Attachment Chip / Error */}
              {attachmentError && (
                <p className="px-2 text-xs font-medium text-clay">{attachmentError}</p>
              )}
              {pendingAttachment && (
                <div className="flex items-center gap-2.5 px-1">
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-forest-900/15 bg-sand/70 px-3 py-1.5 text-xs font-medium text-forest-900">
                    {pendingAttachment.previewUrl ? (
                      <img
                        src={pendingAttachment.previewUrl}
                        alt={pendingAttachment.filename}
                        className="h-7 w-7 rounded-lg object-cover"
                      />
                    ) : (
                      <FileText className="h-4 w-4 text-forest-700" />
                    )}
                    <span className="max-w-[200px] truncate">{pendingAttachment.filename}</span>
                    <button
                      type="button"
                      aria-label="Remove attachment"
                      onClick={() => setPendingAttachment(null)}
                      className="cursor-pointer rounded-full p-0.5 text-forest-700 hover:bg-white hover:text-forest-950"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Stable Voice Listening Banner (width locked, never shifts layout) */}
              {listening && (
                <div className="flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-2xl border border-forest-900/15 bg-forest-950 px-4 py-2.5 text-xs text-white">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden">
                    <span className="flex h-4 shrink-0 items-center gap-0.5">
                      <span className="h-2 w-1 animate-pulse rounded-full bg-lime" />
                      <span className="h-3.5 w-1 animate-pulse rounded-full bg-lime [animation-delay:150ms]" />
                      <span className="h-2.5 w-1 animate-pulse rounded-full bg-lime [animation-delay:300ms]" />
                    </span>
                    <span className="shrink-0 font-semibold text-lime">Listening...</span>
                    <span className="min-w-0 flex-1 truncate text-white/75">
                      {interimVoice || 'Speak naturally; tap Done when finished.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleVoicePitch}
                    className="shrink-0 cursor-pointer rounded-full bg-lime px-3 py-1 text-[11px] font-semibold text-forest-950"
                  >
                    Done
                  </button>
                </div>
              )}

              {/* Rounded Bottom Prompt Bar */}
              <form
                onSubmit={(e) => handleSendMessage(undefined, e)}
                className="flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-[#f3f2ee] p-1.5 pl-2.5"
              >
                <input
                  ref={attachmentInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={handleAttachmentSelect}
                />
                <button
                  type="button"
                  onClick={() => attachmentInputRef.current?.click()}
                  title="Attach reference image or PDF (max 4 MB)"
                  aria-label="Attach reference image or PDF"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-forest-700 transition hover:bg-white hover:text-forest-950"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  ref={chatInputRef}
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    editableTracks.length > 0
                      ? 'Ask a follow-up or update your cards (e.g. change budget to $45)...'
                      : 'Say hi, attach a reference, or describe what you need...'
                  }
                  className="min-w-0 flex-1 bg-transparent text-sm text-forest-950 placeholder:text-forest-700/55 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleVoicePitch}
                  title="Speak your business need"
                  aria-label="Voice pitch"
                  className={cn(
                    'flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition',
                    listening ? 'bg-forest-900 text-lime' : 'text-forest-700 hover:bg-white'
                  )}
                >
                  <Mic className="h-4 w-4" />
                </button>
                <button
                  type="submit"
                  title={description.trim() || pendingAttachment ? 'Send message' : 'Type a message to chat'}
                  disabled={chatMutation.isPending || (!description.trim() && !pendingAttachment)}
                  aria-label="Send message"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-forest-900 text-lime transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:bg-white disabled:text-forest-700/40"
                >
                  {chatMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </button>
              </form>
            </div>
          </main>
        </div>
      </div>

      {/* Live Preview Modal */}
      {showPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest-950/50 p-4"
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            className="w-full max-w-md space-y-3 rounded-[28px] bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-forest-700/70">
                How Talent Sees Your Job
              </p>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-sand text-forest-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ProjectCard project={previewProject} />
          </div>
        </div>
      )}
    </div>
  )
}
