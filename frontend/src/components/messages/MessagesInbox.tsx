import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, CheckCheck, MessageSquare, Search, Send } from 'lucide-react'
import { Link } from 'react-router-dom'
import passportAbenaImg from '@/assets/passport-abena.jpg'
import passportChidiImg from '@/assets/passport-chidi.jpg'
import passportKojoImg from '@/assets/passport-kojo.jpg'
import passportMensahImg from '@/assets/passport-mensah.jpg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'
import { communicationService } from '@/services/communicationService'

interface ChatMessage {
  id: string
  senderRole: 'me' | 'them'
  senderName: string
  text: string
  messageType?: 'text' | 'shortlist' | 'interview' | 'offer' | 'escrow' | 'deliverable'
  actionLabel?: string | null
  time: string
}

interface Conversation {
  id: string
  projectId: string
  projectTitle: string
  counterpartyName: string
  counterpartyRole: string
  counterpartyAvatar: string
  location: string
  unread: number
  messages: ChatMessage[]
}

const STORAGE_KEY_PREFIX = 'proof2pay_inbox_'

function getInitialConversations(userRole: 'client' | 'contributor'): Conversation[] {
  if (userRole === 'client') {
    return [
      {
        id: 'conv-1',
        projectId: 'proj-mensah-pastry',
        projectTitle: 'Mensah Artisan Pastries, Web & Ordering',
        counterpartyName: 'Kojo Boateng',
        counterpartyRole: 'Full-Stack Web Developer',
        counterpartyAvatar: passportKojoImg,
        location: 'Accra, Ghana',
        unread: 1,
        messages: [
          {
            id: 'm1',
            senderRole: 'me',
            senderName: 'You',
            text: 'Welcome Kojo! Excited to get Mensah Pastries online before the busy season.',
            time: 'Yesterday, 2:15 PM',
          },
          {
            id: 'm2',
            senderRole: 'them',
            senderName: 'Kojo Boateng',
            text: 'Thank you! I have shared the staging menu preview in Milestone 2 for your feedback.',
            time: 'Today, 9:40 AM',
          },
        ],
      },
      {
        id: 'conv-2',
        projectId: 'proj-mensah-pastry',
        projectTitle: 'Social Media Launch Pack',
        counterpartyName: 'Abena Osei',
        counterpartyRole: 'Brand & Social Strategist',
        counterpartyAvatar: passportAbenaImg,
        location: 'Kumasi, Ghana',
        unread: 0,
        messages: [
          {
            id: 'm3',
            senderRole: 'them',
            senderName: 'Abena Osei',
            text: 'I uploaded the 12 Instagram templates and caption calendar. Let me know if you want any color tweaks!',
            time: '2 days ago',
          },
          {
            id: 'm4',
            senderRole: 'me',
            senderName: 'You',
            text: 'Looks super clean, Abena. Approving the milestone today.',
            time: '2 days ago',
          },
        ],
      },
      {
        id: 'conv-3',
        projectId: 'proj-mensah-pastry',
        projectTitle: 'Delivery & Inventory Tracker',
        counterpartyName: 'Chidi Okonkwo',
        counterpartyRole: 'Product & Backend Engineer',
        counterpartyAvatar: passportChidiImg,
        location: 'Lagos, Nigeria',
        unread: 0,
        messages: [
          {
            id: 'm5',
            senderRole: 'them',
            senderName: 'Chidi Okonkwo',
            text: 'Hi! I submitted a proposal for your delivery tracker brief and can start this week.',
            time: '3 days ago',
          },
        ],
      },
    ]
  }

  return [
    {
      id: 'conv-c1',
      projectId: 'proj-mensah-pastry',
      projectTitle: 'Mensah Artisan Pastries, Web & Ordering',
      counterpartyName: 'Kwame Mensah',
      counterpartyRole: 'Mensah Artisan Pastries · Client',
      counterpartyAvatar: passportMensahImg,
      location: 'Kumasi, Ghana',
      unread: 1,
      messages: [
        {
          id: 'cm1',
          senderRole: 'them',
          senderName: 'Kwame Mensah',
          text: 'Welcome Kojo! Excited to get Mensah Pastries online before the December rush.',
          time: 'Yesterday, 2:15 PM',
        },
        {
          id: 'cm2',
          senderRole: 'me',
          senderName: 'You',
          text: 'Thanks Mr. Mensah! I just pushed the mobile ordering menu preview for your review.',
          time: 'Yesterday, 4:05 PM',
        },
        {
          id: 'cm3',
          senderRole: 'them',
          senderName: 'Kwame Mensah',
          text: 'Just checked it on my phone, the pastry photos look great! Can we add mobile money checkout next?',
          time: 'Today, 10:12 AM',
        },
      ],
    },
    {
      id: 'conv-c2',
      projectId: 'proj-mensah-pastry',
      projectTitle: 'Rift Valley Roasters, Storefront',
      counterpartyName: 'Rift Valley Roasters',
      counterpartyRole: 'Specialty Coffee · Client',
      counterpartyAvatar: passportAbenaImg,
      location: 'Nairobi, Kenya',
      unread: 0,
      messages: [
        {
          id: 'cm4',
          senderRole: 'them',
          senderName: 'Rift Valley Roasters',
          text: 'We reviewed your Proof of Work record and would love to discuss our wholesale portal.',
          time: '3 days ago',
        },
      ],
    },
  ]
}

const QUICK_REPLIES = [
  'Sounds good, let’s move forward!',
  'I just uploaded the latest update.',
  'Can we review the milestone today?',
]

export function MessagesInbox() {
  const { user } = useAuth()
  const role: 'client' | 'contributor' = user?.role === 'client' ? 'client' : 'contributor'
  const storageKey = `${STORAGE_KEY_PREFIX}${role}_${user?.id ?? 'demo'}`

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {
      // ignore storage errors
    }
    return getInitialConversations(role)
  })

  const [selectedId, setSelectedId] = useState<string>(() => conversations[0]?.id ?? '')
  const [mobileShowThread, setMobileShowThread] = useState(false)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (env.useMockData) return
    let cancelled = false
    communicationService
      .listConversations()
      .then((remote) => {
        if (!cancelled && remote.length > 0) {
          const mapped: Conversation[] = remote.map((c) => ({
            id: c.id,
            projectId: c.projectId,
            projectTitle: c.projectTitle,
            counterpartyName: c.counterpartyName,
            counterpartyRole: c.counterpartyRole,
            counterpartyAvatar: c.counterpartyAvatar || passportKojoImg,
            location: c.location,
            unread: c.unread,
            messages: c.messages,
          }))
          setConversations(mapped)
          setSelectedId(mapped[0].id)
        }
      })
      .catch(() => {
        // fallback to local inbox if backend has no threads yet
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(conversations))
    } catch {
      // ignore storage errors
    }
  }, [conversations, storageKey])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter(
      (c) =>
        c.counterpartyName.toLowerCase().includes(q) ||
        c.projectTitle.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q)
    )
  }, [conversations, search])

  const active = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? filtered[0] ?? conversations[0],
    [conversations, filtered, selectedId]
  )

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [active?.id, active?.messages.length])

  const handleSelect = (convId: string) => {
    setSelectedId(convId)
    setMobileShowThread(true)
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unread: 0 } : c))
    )
  }

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? draft).trim()
    if (!text || !active) return

    let newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderRole: 'me',
      senderName: user?.fullName || 'You',
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    if (!env.useMockData) {
      try {
        const saved = await communicationService.sendMessage(active.id, text)
        if (saved) newMsg = saved
      } catch {
        // keep optimistic local message if conversation is local-only
      }
    }

    setConversations((prev) =>
      prev.map((c) =>
        c.id === active.id
          ? { ...c, unread: 0, messages: [...c.messages, newMsg] }
          : c
      )
    )
    if (!textOverride) setDraft('')
  }

  const totalUnread = conversations.reduce((sum, c) => sum + c.unread, 0)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest-900">Messages</h1>
          <p className="text-sm text-forest-700/70">
            Direct conversations with your matched {role === 'client' ? 'talent' : 'clients'} and active workspaces
          </p>
        </div>
        {totalUnread > 0 && (
          <Badge variant="dark">{totalUnread} unread</Badge>
        )}
      </div>

      <div className="glass grid h-[calc(100dvh-13rem)] min-h-[480px] overflow-hidden rounded-[24px] sm:rounded-[28px] lg:h-[620px] lg:grid-cols-[320px_1fr]">
        {/* Conversation list */}
        <div
          className={cn(
            'min-h-0 flex-col border-b border-forest-900/10 lg:border-b-0 lg:border-r',
            mobileShowThread ? 'hidden lg:flex' : 'flex'
          )}
        >
          <div className="border-b border-forest-900/10 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-700/50" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search people or projects..."
                className="pl-10"
              />
            </div>
          </div>

          <div className="no-scrollbar flex-1 divide-y divide-forest-900/5 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-sm text-forest-700/65">
                No conversations match &ldquo;{search}&rdquo;.
              </div>
            ) : (
              filtered.map((conv) => {
                const lastMsg = conv.messages[conv.messages.length - 1]
                const isSelected = active?.id === conv.id
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelect(conv.id)}
                    className={cn(
                      'flex w-full cursor-pointer items-start gap-3 p-4 text-left transition',
                      isSelected
                        ? 'bg-forest-900/[0.06]'
                        : 'hover:bg-forest-900/[0.03]'
                    )}
                  >
                    <img
                      src={conv.counterpartyAvatar}
                      alt={conv.counterpartyName}
                      className="h-11 w-11 shrink-0 rounded-full border border-forest-900/15 object-cover object-top"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-display text-sm font-semibold text-forest-900">
                          {conv.counterpartyName}
                        </p>
                        {conv.unread > 0 && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-1.5 text-[10px] font-bold text-forest-950">
                            {conv.unread}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] font-medium text-forest-700/70">
                        {conv.projectTitle}
                      </p>
                      {lastMsg && (
                        <p className="mt-1 truncate text-xs text-forest-800/70">
                          {lastMsg.senderRole === 'me' ? 'You: ' : ''}
                          {lastMsg.text}
                        </p>
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Active chat thread */}
        {active ? (
          <div
            className={cn(
              'min-h-0 min-w-0 flex-col',
              mobileShowThread ? 'flex' : 'hidden lg:flex'
            )}
          >
            {/* Thread header */}
            <div className="flex items-center justify-between gap-2 border-b border-forest-900/10 px-3.5 py-3 sm:px-5 sm:py-4">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  aria-label="Back to conversations"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-forest-900/15 bg-white/80 text-forest-900 lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <img
                  src={active.counterpartyAvatar}
                  alt={active.counterpartyName}
                  className="h-10 w-10 shrink-0 rounded-full border border-forest-900/15 object-cover object-top sm:h-11 sm:w-11"
                />
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-forest-900">
                    {active.counterpartyName}
                  </p>
                  <p className="truncate text-[11px] text-forest-700/70 sm:text-xs">
                    {active.counterpartyRole} · {active.location}
                  </p>
                </div>
              </div>
              <Button variant="dark" size="sm" className="shrink-0 px-3 sm:px-4" asChild>
                <Link to={`/workspace/${active.projectId}`}>
                  <span className="hidden sm:inline">Open Workspace</span>
                  <span className="sm:hidden">Workspace</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>

            {/* Messages */}
            <div className="no-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto p-3.5 sm:p-5">
              {active.messages.map((msg) => {
                const isMe = msg.senderRole === 'me'
                return (
                  <div
                    key={msg.id}
                    className={cn('flex flex-col', isMe ? 'items-end' : 'items-start')}
                  >
                    <div
                      className={cn(
                        'max-w-[80%] rounded-[20px] px-4 py-3 text-sm leading-relaxed',
                        isMe
                          ? 'bg-forest-900 text-white shadow-sm'
                          : 'border border-forest-900/10 bg-white/85 text-forest-900 shadow-sm'
                      )}
                    >
                      {msg.actionLabel && (
                        <span
                          className={cn(
                            'mb-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            isMe ? 'bg-lime text-forest-950' : 'bg-forest-900/10 text-forest-900'
                          )}
                        >
                          {msg.actionLabel}
                        </span>
                      )}
                      <p className={cn(isMe ? 'text-white' : 'text-forest-900')}>{msg.text}</p>
                    </div>
                    <span className="mt-1 inline-flex items-center gap-1 px-1 text-[11px] text-forest-700/55">
                      {msg.time}
                      {isMe && <CheckCheck className="h-3 w-3 text-forest-700" />}
                    </span>
                  </div>
                )
              })}
              <div ref={bottomRef} />
            </div>

            {/* Quick replies + Composer */}
            <div className="border-t border-forest-900/10 bg-white/40 p-3 sm:p-4">
              <div className="no-scrollbar mb-2.5 flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:mb-3 sm:flex-wrap">
                {QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr}
                    type="button"
                    onClick={() => handleSend(qr)}
                    className="shrink-0 cursor-pointer rounded-full border border-forest-900/10 bg-white/75 px-3 py-1 text-[11px] font-medium text-forest-800 transition hover:border-forest-900/25 hover:bg-white"
                  >
                    {qr}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleSend()
                }}
                className="flex items-center gap-2"
              >
                <Input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message ${active.counterpartyName}...`}
                  className="min-w-0 flex-1 bg-white/85"
                />
                <Button type="submit" variant="dark" className="shrink-0 px-3.5 sm:px-5" disabled={!draft.trim()}>
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-10 text-center text-forest-700/65">
            <MessageSquare className="mb-3 h-10 w-10 opacity-40" />
            <p className="font-display text-base font-semibold text-forest-900">
              Select a conversation
            </p>
            <p className="mt-1 text-sm">Choose a thread on the left to start messaging.</p>
          </div>
        )}
      </div>
    </div>
  )
}
