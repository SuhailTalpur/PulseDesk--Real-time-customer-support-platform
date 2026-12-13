import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Paperclip,
  RotateCcw,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { usePulseStore } from '../store/usePulseStore';
import { Attachment, Organization, Ticket, TicketPriority } from '../types';

interface TicketConversationPanelProps {
  ticket: Ticket;
  org: Organization;
  role: 'admin' | 'agent';
  onResolvedByAgent?: () => void;
}

export const TicketConversationPanel: React.FC<TicketConversationPanelProps> = ({
  ticket,
  org,
  role,
  onResolvedByAgent,
}) => {
  const {
    user,
    activeTicketMessages,
    typingUsersByTicket,
    updateTicket,
    inviteAgentToTicket,
    sendTicketMessage,
    emitTyping,
  } = usePulseStore();

  const [body, setBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTicketMessages.length, ticket.id]);

  const typingList = (typingUsersByTicket[ticket.id] || []).filter((n) => n !== user?.name);

  const invitableAgents = org.members.filter(
    (m) => m.userId !== ticket.assignedAgentId && !ticket.collaboratorIds.includes(m.userId)
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<{ attachment: Attachment }>('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPendingAttachments((prev) => [...prev, res.data.attachment]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'File upload failed.';
      setError(msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() && pendingAttachments.length === 0) return;
    setSending(true);
    setError(null);
    try {
      await sendTicketMessage(ticket.id, {
        body: body.trim(),
        attachments: pendingAttachments,
        isInternal,
      });
      setBody('');
      setPendingAttachments([]);
      emitTyping(ticket.id, false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to send message.';
      setError(msg);
    } finally {
      setSending(false);
    }
  };

  const handleInputTyping = (val: string) => {
    setBody(val);
    emitTyping(ticket.id, true);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      emitTyping(ticket.id, false);
    }, 1500);
  };

  const handleStatusChange = async (nextStatus: 'open' | 'resolved') => {
    setError(null);
    try {
      await updateTicket(ticket.id, { status: nextStatus });
      if (nextStatus === 'resolved' && role === 'agent') {
        onResolvedByAgent?.();
      }
    } catch {
      setError('Failed to update ticket status.');
    }
  };

  const handlePriorityChange = async (priority: TicketPriority) => {
    setError(null);
    try {
      await updateTicket(ticket.id, { priority });
    } catch {
      setError('Failed to update priority.');
    }
  };

  const handleAssignAgent = async (agentId: string) => {
    setError(null);
    try {
      await updateTicket(ticket.id, { assignedAgentId: agentId || null });
    } catch {
      setError('Failed to assign agent.');
    }
  };

  const handleInviteAgent = async (agentId: string) => {
    setError(null);
    try {
      await inviteAgentToTicket(ticket.id, agentId);
      setInviteOpen(false);
    } catch {
      setError('Failed to invite agent to conversation.');
    }
  };

  const collaboratorNames = ticket.collaboratorIds
    .map((id) => org.members.find((m) => m.userId === id)?.name)
    .filter(Boolean);

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-medium text-slate-700 tabular-nums">{ticket.ticketNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{ticket.customerName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{ticket.customerEmail}</span>
          </div>
          <h2 className="text-base font-semibold text-slate-900 truncate">{ticket.subject}</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>
              Status:{' '}
              <strong className={ticket.status === 'open' ? 'text-emerald-700' : 'text-slate-700'}>
                {ticket.status === 'open' ? 'Open' : 'Resolved'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>Assigned: {ticket.assignedAgentName || 'Unassigned'}</span>
            {collaboratorNames.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Collaborators: {collaboratorNames.join(', ')}</span>
              </>
            )}
            {typeof ticket.csatScore === 'number' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-blue-700 font-medium">CSAT: {ticket.csatScore}/5</span>
              </>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {role === 'admin' && (
            <select
              aria-label="Assign agent"
              value={ticket.assignedAgentId || ''}
              onChange={(e) => handleAssignAgent(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
            >
              <option value="">Unassigned</option>
              {org.members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name} {m.online ? '(Online)' : ''}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Ticket priority"
            value={ticket.priority}
            onChange={(e) => handlePriorityChange(e.target.value as TicketPriority)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
          >
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
            <option value="urgent">Urgent Priority</option>
          </select>

          <div className="relative">
            <button
              type="button"
              onClick={() => setInviteOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Agent</span>
            </button>

            {inviteOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setInviteOpen(false)} />
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-30 p-2">
                  <p className="px-2 py-1 text-xs font-semibold text-slate-700">Invite teammate to chat</p>
                  {invitableAgents.length === 0 ? (
                    <p className="px-2 py-2 text-xs text-slate-500">All org agents are already on this ticket.</p>
                  ) : (
                    <div className="mt-1 space-y-0.5 max-h-48 overflow-y-auto">
                      {invitableAgents.map((agent) => (
                        <button
                          key={agent.userId}
                          type="button"
                          onClick={() => handleInviteAgent(agent.userId)}
                          className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg hover:bg-slate-100 text-slate-800 flex items-center justify-between cursor-pointer"
                        >
                          <span className="truncate">{agent.name}</span>
                          <span className="text-[11px] text-slate-400">
                            {agent.online ? 'Online' : 'Offline'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {ticket.status === 'open' ? (
            <button
              type="button"
              onClick={() => handleStatusChange('resolved')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Resolve Ticket</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleStatusChange('open')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-900 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50">
        {activeTicketMessages.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">No messages in this conversation yet.</div>
        ) : (
          activeTicketMessages.map((msg) => {
            if (msg.senderRole === 'system') {
              return (
                <div key={msg.id} className="text-center py-1">
                  <span className="text-xs text-slate-500">
                    {msg.body} · {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            }

            const isCustomer = msg.senderRole === 'customer';
            return (
              <div key={msg.id} className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1 px-1">
                  <span className="font-medium text-slate-700">{msg.senderName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {msg.isInternal
                      ? 'Internal Note'
                      : msg.senderRole === 'customer'
                        ? 'Customer'
                        : msg.senderRole === 'admin'
                          ? 'Admin'
                          : 'Agent'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                <div
                  className={`max-w-[78%] rounded-xl px-4 py-2.5 text-sm leading-relaxed border ${
                    msg.isInternal
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : isCustomer
                        ? 'bg-white border-slate-200 text-slate-900'
                        : 'bg-blue-600 border-blue-600 text-white'
                  }`}
                >
                  {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}

                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {msg.attachments.map((att) => {
                        const isImg = att.mimeType.startsWith('image/');
                        return isImg ? (
                          <a
                            key={att.id}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="block rounded-lg overflow-hidden border border-black/10"
                          >
                            <img
                              src={att.url}
                              alt={att.name}
                              referrerPolicy="no-referrer"
                              className="max-h-52 object-cover"
                            />
                          </a>
                        ) : (
                          <a
                            key={att.id}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className={`flex items-center gap-2 text-xs underline ${
                              isCustomer || msg.isInternal ? 'text-blue-700' : 'text-white'
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{att.name}</span>
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {typingList.length > 0 && (
          <div className="text-xs text-slate-500 italic">{typingList.join(', ')} typing...</div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-slate-200 bg-white p-4">
        {error && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {ticket.status === 'resolved' && !isInternal ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <span>
              This conversation is marked Resolved. Customer replies are closed. Switch to Internal Note or reopen
              to continue.
            </span>
            <button
              type="button"
              onClick={() => setIsInternal(true)}
              className="font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Write Internal Note
            </button>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setIsInternal(false)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    !isInternal ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Reply to Customer
                </button>
                <button
                  type="button"
                  onClick={() => setIsInternal(true)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    isInternal ? 'bg-amber-100 text-amber-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Internal Note
                </button>
              </div>
            </div>

            {pendingAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {pendingAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700"
                  >
                    <span className="truncate max-w-[160px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setPendingAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                className="hidden"
                accept="image/*,.pdf,.txt,.csv,.doc,.docx"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                title="Attach screenshot or document"
                className="p-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer shrink-0"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <textarea
                rows={2}
                value={body}
                onChange={(e) => handleInputTyping(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend(e);
                  }
                }}
                placeholder={
                  isInternal
                    ? 'Add an internal note visible only to teammates...'
                    : 'Type your reply to the customer...'
                }
                className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
              />

              <button
                type="submit"
                disabled={sending || uploading || (!body.trim() && pendingAttachments.length === 0)}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'Sending' : 'Send'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
