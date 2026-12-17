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
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    } else {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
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
    <div className="flex flex-col h-full min-h-0 bg-white border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] overflow-hidden">
      {/* Header */}
      <div className="shrink-0 px-5 py-4 bg-gradient-to-r from-purple-50/70 via-white to-violet-50/40 border-b border-purple-100 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-semibold text-purple-700 bg-purple-100/70 px-2 py-0.5 rounded-md tabular-nums">
              {ticket.ticketNumber}
            </span>
            <span aria-hidden="true" className="text-purple-300">·</span>
            <span className="font-medium text-slate-800">{ticket.customerName}</span>
            <span aria-hidden="true" className="text-purple-300">·</span>
            <span className="truncate">{ticket.customerEmail}</span>
          </div>
          <h2 className="text-base font-bold text-slate-900 truncate">{ticket.subject}</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span>Status:</span>
              <strong
                className={
                  ticket.status === 'open'
                    ? 'text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full text-[11px]'
                    : 'text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full text-[11px]'
                }
              >
                {ticket.status === 'open' ? 'Open' : 'Resolved'}
              </strong>
            </span>
            <span aria-hidden="true" className="text-purple-300">·</span>
            <span>
              Assigned:{' '}
              <strong className="font-semibold text-purple-900">
                {ticket.assignedAgentName || 'Unassigned'}
              </strong>
            </span>
            {collaboratorNames.length > 0 && (
              <>
                <span aria-hidden="true" className="text-purple-300">·</span>
                <span>Collaborators: {collaboratorNames.join(', ')}</span>
              </>
            )}
            {typeof ticket.csatScore === 'number' && (
              <>
                <span aria-hidden="true" className="text-purple-300">·</span>
                <span className="tabular-nums text-purple-700 bg-purple-50 border border-purple-100 px-2 py-0.5 rounded-full text-[11px] font-semibold">
                  CSAT: {ticket.csatScore}/5
                </span>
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
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-purple-200 hover:border-purple-400 rounded-xl text-slate-800 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15 transition-all"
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
            className="px-2.5 py-1.5 text-xs font-medium bg-white border border-purple-200 hover:border-purple-400 rounded-xl text-slate-800 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15 transition-all"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-purple-200 hover:bg-purple-50 text-purple-700 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Agent</span>
            </button>

            {inviteOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setInviteOpen(false)} />
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-purple-100 rounded-xl shadow-xl shadow-purple-950/10 z-30 p-2">
                  <p className="px-2 py-1 text-xs font-bold text-purple-950">Invite teammate to chat</p>
                  {invitableAgents.length === 0 ? (
                    <p className="px-2 py-2 text-xs text-slate-500">All org agents are already on this ticket.</p>
                  ) : (
                    <div className="mt-1 space-y-0.5 max-h-48 overflow-y-auto">
                      {invitableAgents.map((agent) => (
                        <button
                          key={agent.userId}
                          type="button"
                          onClick={() => handleInviteAgent(agent.userId)}
                          className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg hover:bg-purple-50 text-slate-800 flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <span className="truncate font-medium">{agent.name}</span>
                          <span
                            className={`text-[11px] font-medium ${
                              agent.online ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          >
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Resolve Ticket</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleStatusChange('open')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-gradient-to-r from-purple-700 to-violet-800 hover:from-purple-800 hover:to-violet-900 text-white rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages — strictly scrollable container */}
      <div
        ref={messagesContainerRef}
        className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4 bg-gradient-to-b from-purple-50/25 via-white to-purple-50/20"
      >
        {activeTicketMessages.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">No messages in this conversation yet.</div>
        ) : (
          activeTicketMessages.map((msg) => {
            if (msg.senderRole === 'system') {
              return (
                <div key={msg.id} className="text-center py-1">
                  <span className="inline-block text-[11px] font-medium text-purple-900/60 bg-purple-50/80 border border-purple-100/80 px-3 py-1 rounded-full">
                    {msg.body} ·{' '}
                    <span className="tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                </div>
              );
            }

            const isCustomer = msg.senderRole === 'customer';
            return (
              <div key={msg.id} className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1 px-1">
                  <span className="font-semibold text-slate-700">{msg.senderName}</span>
                  <span aria-hidden="true" className="text-purple-300">·</span>
                  <span className={msg.isInternal ? 'text-amber-700 font-semibold' : 'text-purple-700/75 font-medium'}>
                    {msg.isInternal
                      ? 'Internal Note'
                      : msg.senderRole === 'customer'
                        ? 'Customer'
                        : msg.senderRole === 'admin'
                          ? 'Admin'
                          : 'Agent'}
                  </span>
                  <span aria-hidden="true" className="text-purple-300">·</span>
                  <span className="tabular-nums">
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                <div
                  className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed border shadow-2xs ${
                    msg.isInternal
                      ? 'bg-amber-50/90 border-amber-200 text-amber-950 rounded-tr-sm'
                      : isCustomer
                        ? 'bg-white border-purple-100 text-slate-900 rounded-tl-sm'
                        : 'bg-gradient-to-br from-purple-600 to-violet-600 border-purple-600 text-white shadow-purple-600/15 rounded-tr-sm'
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
                            className="block rounded-xl overflow-hidden border border-black/10"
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
                              isCustomer || msg.isInternal ? 'text-purple-700' : 'text-white'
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
          <div className="inline-flex items-center gap-2 text-xs font-medium text-purple-700 bg-purple-50 border border-purple-100 px-3 py-1 rounded-full italic">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-bounce" />
            <span>{typingList.join(', ')} typing...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-purple-100 bg-white p-4">
        {error && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        {ticket.status === 'resolved' && !isInternal ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-purple-50/50 border border-purple-100 text-xs text-slate-600">
            <span>
              This conversation is marked Resolved. Customer replies are closed. Switch to Internal Note or reopen
              to continue.
            </span>
            <button
              type="button"
              onClick={() => setIsInternal(true)}
              className="font-semibold text-purple-700 hover:text-purple-800 cursor-pointer"
            >
              Write Internal Note
            </button>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-1 p-1 bg-purple-50/80 border border-purple-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setIsInternal(false)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    !isInternal
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-purple-900/65 hover:text-purple-900'
                  }`}
                >
                  Reply to Customer
                </button>
                <button
                  type="button"
                  onClick={() => setIsInternal(true)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    isInternal
                      ? 'bg-amber-200/90 text-amber-950 shadow-xs'
                      : 'text-purple-900/65 hover:text-purple-900'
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
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200/80 text-xs font-medium text-purple-900"
                  >
                    <span className="truncate max-w-[160px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setPendingAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="text-purple-500 hover:text-purple-900 cursor-pointer"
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
                className="p-2.5 rounded-xl border border-purple-200 bg-white hover:bg-purple-50 text-purple-600 transition-colors cursor-pointer shrink-0"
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
                className="flex-1 px-3.5 py-2 text-sm bg-white border border-purple-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 resize-none transition-all"
              />

              <button
                type="submit"
                disabled={sending || uploading || (!body.trim() && pendingAttachments.length === 0)}
                className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm shadow-purple-600/20 transition-all inline-flex items-center gap-1.5 cursor-pointer shrink-0"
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