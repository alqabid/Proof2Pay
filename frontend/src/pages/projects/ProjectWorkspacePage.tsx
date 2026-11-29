import { useState } from 'react'
import {
  CheckCircle2,
  Clock,
  FileUp,
  MessageSquare,
  RotateCcw,
  Send,
} from 'lucide-react'
import { useParams } from 'react-router-dom'
import { ErrorState, LoadingState, StatusBadge } from '@/components/common/StateFeedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { Progress, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/hooks/useQueries'
import { formatDate } from '@/lib/utils'

export function ProjectWorkspacePage() {
  const { projectId = 'proj-mensah-pastry' } = useParams()
  const { user } = useAuth()
  const { data: workspace, isLoading, isError } = useWorkspace(projectId)

  const [newMessage, setNewMessage] = useState('')
  const [localMessages, setLocalMessages] = useState<
    Array<{ id: string; senderName: string; content: string; sentAt: string }>
  >([])
  const [submissionNote, setSubmissionNote] = useState('')
  const [submissionSent, setSubmissionSent] = useState(false)
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null)

  if (isLoading) return <LoadingState label="Loading project workspace..." />
  if (isError || !workspace) return <ErrorState message="Could not load project workspace." />

  const allMessages = [...workspace.messages, ...localMessages]

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim()) return
    setLocalMessages((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        senderName: user?.fullName || 'You',
        content: newMessage.trim(),
        sentAt: new Date().toISOString(),
      },
    ])
    setNewMessage('')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{workspace.project.category}</Badge>
                <StatusBadge status={workspace.project.status} />
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold text-slate-900">
                {workspace.project.title}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Client: <strong>{workspace.project.clientBusiness}</strong> • Contributor:{' '}
                <strong>{workspace.contributorName}</strong>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-slate-500">Overall Completion</p>
              <p className="font-display text-2xl font-bold text-emerald-700">
                {workspace.progressPercent}%
              </p>
            </div>
          </div>
          <Progress value={workspace.progressPercent} />
        </CardContent>
      </Card>

      {feedbackNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          {feedbackNotice}
        </div>
      )}

      <Tabs defaultValue="milestones">
        <TabsList>
          <TabsTrigger value="milestones">Milestones &amp; Deliverables</TabsTrigger>
          <TabsTrigger value="submissions">Submissions &amp; Review</TabsTrigger>
          <TabsTrigger value="messages">Communication ({allMessages.length})</TabsTrigger>
          <TabsTrigger value="overview">Project Requirements</TabsTrigger>
        </TabsList>

        {/* Milestones */}
        <TabsContent value="milestones" className="space-y-4">
          {workspace.milestones.map((ms, index) => (
            <Card key={ms.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase text-slate-400">
                      Milestone {index + 1}
                    </span>
                    <StatusBadge status={ms.status} />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{ms.title}</h3>
                  <p className="text-sm text-slate-600">{ms.description}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {ms.deliverables.map((d) => (
                      <Badge key={d} variant="outline">
                        {d}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="shrink-0 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Due {formatDate(ms.dueDate)}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* Submissions & Feedback */}
        <TabsContent value="submissions" className="space-y-4">
          {workspace.submissions.map((sub) => (
            <Card key={sub.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">
                    Submitted by {sub.submittedBy} • {formatDate(sub.submittedAt)}
                  </p>
                  <StatusBadge status={sub.status} />
                </div>
                <p className="text-sm text-slate-600">{sub.summary}</p>
                <div className="flex flex-wrap gap-2">
                  {sub.fileUrls.map((file) => (
                    <Badge key={file} variant="secondary">
                      {file}
                    </Badge>
                  ))}
                </div>
                {sub.feedback ? (
                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    <strong>Client Feedback:</strong> {sub.feedback}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        setFeedbackNotice(
                          'Deliverable approved! Proof of Work eligibility updated for client sign-off.'
                        )
                      }
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve Deliverable
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setFeedbackNotice('Revision request sent to contributor in workspace.')
                      }
                    >
                      <RotateCcw className="h-4 w-4" />
                      Request Revision
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Upload new submission */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Submit Milestone Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                rows={3}
                placeholder="Describe what you completed, include preview links or file notes..."
                value={submissionNote}
                onChange={(e) => setSubmissionNote(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  {submissionSent
                    ? 'Submission recorded in workspace.'
                    : 'Ready for client review'}
                </span>
                <Button
                  size="sm"
                  onClick={() => {
                    if (submissionNote.trim()) {
                      setSubmissionSent(true)
                      setSubmissionNote('')
                    }
                  }}
                >
                  <FileUp className="h-4 w-4" />
                  Submit Deliverable
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Communication */}
        <TabsContent value="messages">
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="space-y-3">
                {allMessages.map((m) => (
                  <div key={m.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-800">{m.senderName}</span>
                      <span>{formatDate(m.sentAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{m.content}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendMessage} className="flex gap-2 border-t border-slate-100 pt-4">
                <Input
                  placeholder="Write a message in this workspace..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                />
                <Button type="submit">
                  <Send className="h-4 w-4" />
                  Send
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Requirements */}
        <TabsContent value="overview">
          <Card>
            <CardContent className="space-y-4 p-6 text-sm text-slate-700">
              <div>
                <h3 className="font-semibold text-slate-900">Overview</h3>
                <p className="mt-1">{workspace.project.overview}</p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Problem Statement</h3>
                <p className="mt-1">{workspace.project.problemStatement}</p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Required Deliverables</h3>
                <ul className="mt-2 space-y-1">
                  {workspace.project.deliverables.map((d) => (
                    <li key={d} className="flex items-center gap-2">
                      <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
