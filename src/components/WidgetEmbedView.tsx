import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { FileText, MessageSquare, Paperclip, Send, Star, X } from 'lucide-react';
import { api, BACKEND_URL } from '../lib/api';
import { Attachment, Ticket, TicketMessage, TicketPriority } from '../types';

interface WidgetOrgInfo {
  id: string;
  name: string;
  welcomeMessage: string;
  accentColor: string;
  onlineAgentsCount: number;
}

interface WidgetEmbedViewProps {
  orgId: string;
  onClose?: () => void;
}

export const WidgetEmbedView: React.FC<WidgetEmbedViewProps> = ({ orgId, onClose }) => {
  const [orgInfo, setOrgInfo] = useState<WidgetOrgInfo | null>(null);
  const [loadingOrg, setLoadingOrg] = useState(true);
  const [orgError, setOrgError] = useState<string | null>(null);

  // Start form
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [initialMessage, setInitialMessage] = useState('');
  const [startAttachments, setStartAttachments] = useState<Attachment[]>([]);
  const [submittingStart, setSubmittingStart] = useState(false);

  // Active ticket chat
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [replyBody, setReplyBody] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [agentTyping, setAgentTyping] = useState<string | null>(null);

  // CSAT rating after resolution
  const [csatScore, setCsatScore] = useState<number>(5);
  const [csatFeedback, setCsatFeedback] = useState('');
  const [csatSubmitting, setCsatSubmitting] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const startFileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLoadingOrg(true);
    setOrgError(null);
    api
      .get<{ organization: WidgetOrgInfo }>(`/widget/org/${orgId}`)
      .then((res) => setOrgInfo(res.data.organization))
      .catch(() => setOrgError('Support widget could not find this organization.'))
      .finally(() => setLoadingOrg(false));
  }, [orgId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!ticket || !customerToken) return;
    const sock = io(BACKEND_URL, {
      auth: { customerToken },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = sock;

    sock.on('connect', () => {
      sock.emit('ticket:join', { ticketId: ticket.id, customerToken });
    });

    sock.on('ticket:message', (msg: TicketMessage) => {
      if (msg.isInternal) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });

    sock.on('ticket:updated', (updated: Ticket) => {
      if (updated.id === ticket.id) setTicket(updated);
    });

    sock.on('ticket:resolved', (updated: Ticket) => {
      if (updated.id === ticket.id) setTicket(updated);
    });

    sock.on('ticket:typing', ({ senderName, isTyping }: { senderName: string; isTyping: boolean }) => {
      setAgentTyping(isTyping ? senderName : null);
    });

    return () => {
      sock.disconnect();
      socketRef.current = null;
    };
  }, [ticket?.id, customerToken]);

  const uploadFile = async (file: File): Promise<Attachment> => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await api.post<{ attachment: Attachment }>('/upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.attachment;
  };

  const handleStartTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingStart(true);
    try {
      const res = await api.post<{ ticket: Ticket; messages: TicketMessage[]; customerToken: string }>(
        `/widget/org/${orgId}/tickets`,
        {
          customerName,
          customerEmail,
          subject,
          priority,
          message: initialMessage,
          attachments: startAttachments,
        }
      );
      setTicket(res.data.ticket);
      setMessages(res.data.messages);
      setCustomerToken(res.data.customerToken);
    } finally {
      setSubmittingStart(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !customerToken) return;
    if (!replyBody.trim() && replyAttachments.length === 0) return;

    setSending(true);
    try {
      const res = await api.post<{ message: TicketMessage; ticket: Ticket }>(
        `/widget/tickets/${ticket.id}/messages`,
        {
          body: replyBody.trim(),
          attachments: replyAttachments,
        },
        {
          headers: { 'x-customer-token': customerToken },
        }
      );
      setMessages((prev) => (prev.some((m) => m.id === res.data.message.id) ? prev : [...prev, res.data.message]));
      setTicket(res.data.ticket);
      setReplyBody('');
      setReplyAttachments([]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmitCsat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !customerToken) return;
    setCsatSubmitting(true);
    try {
      const res = await api.post<{ ticket: Ticket }>(
        `/widget/tickets/${ticket.id}/csat`,
        { score: csatScore, feedback: csatFeedback },
        { headers: { 'x-customer-token': customerToken } }
      );
      setTicket(res.data.ticket);
    } finally {
      setCsatSubmitting(false);
    }
  };

  const accent = orgInfo?.accentColor || '#2563EB';

  if (loadingOrg) {
    return (
      <div className="h-full flex items-center justify-center bg-white text-xs text-slate-500 p-6">
        Connecting to support...
      </div>
    );
  }

  if (orgError || !orgInfo) {
    return (
      <div className="h-full flex items-center justify-center bg-white text-xs text-red-600 p-6 text-center">
        {orgError || 'Organization unavailable.'}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white text-slate-900">
      {/* Header */}
      <div
        style={{ backgroundColor: accent }}
        className="px-4 py-3.5 text-white flex items-center justify-between shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <MessageSquare className="w-4 h-4 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold truncate">{orgInfo.name}</h2>
            <p className="text-[11px] text-white/85 tabular-nums">
              {orgInfo.onlineAgentsCount > 0
                ? `${orgInfo.onlineAgentsCount} support ${orgInfo.onlineAgentsCount === 1 ? 'agent' : 'agents'} online`
                : 'Leave a message — we will reply shortly'}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close widget"
            className="p-1 rounded-md hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Body */}
      {!ticket ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
            {orgInfo.welcomeMessage}
          </div>

          <form onSubmit={handleStartTicket} className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Your Name</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Jordan Taylor"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="jordan@example.com"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Need help with..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TicketPriority)}
                  className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">How can we help?</label>
              <textarea
                rows={3}
                required={startAttachments.length === 0}
                value={initialMessage}
                onChange={(e) => setInitialMessage(e.target.value)}
                placeholder="Describe your issue..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg resize-none"
              />
            </div>

            {startAttachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {startAttachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-[11px] text-slate-700"
                  >
                    <span className="truncate max-w-[120px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setStartAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <input
                ref={startFileRef}
                type="file"
                className="hidden"
                accept="image/*,.pdf,.txt,.csv,.doc,.docx"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  try {
                    const att = await uploadFile(file);
                    setStartAttachments((p) => [...p, att]);
                  } finally {
                    setUploading(false);
                  }
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => startFileRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>{uploading ? 'Uploading...' : 'Attach file'}</span>
              </button>

              <button
                type="submit"
                disabled={submittingStart || uploading}
                style={{ backgroundColor: accent }}
                className="px-4 py-2 text-xs font-medium text-white rounded-lg cursor-pointer disabled:opacity-50"
              >
                {submittingStart ? 'Starting Chat...' : 'Start Live Chat'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          <div className="px-4 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-[11px] text-slate-600">
            <span className="font-mono font-medium tabular-nums">{ticket.ticketNumber}</span>
            <span className="truncate max-w-[180px]">{ticket.subject}</span>
            <span className={ticket.status === 'open' ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
              {ticket.status === 'open' ? 'Open' : 'Resolved'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
            {messages.map((msg) => {
              if (msg.senderRole === 'system') {
                return (
                  <div key={msg.id} className="text-center text-[11px] text-slate-500 py-1">
                    {msg.body}
                  </div>
                );
              }
              const mine = msg.senderRole === 'customer';
              return (
                <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <span className="text-[10px] text-slate-500 mb-0.5 px-1">
                    {msg.senderName} ·{' '}
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <div
                    style={mine ? { backgroundColor: accent, borderColor: accent } : undefined}
                    className={`max-w-[82%] rounded-xl px-3 py-2 text-xs leading-relaxed border ${
                      mine ? 'text-white' : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}
                    {msg.attachments?.map((att) =>
                      att.mimeType.startsWith('image/') ? (
                        <a key={att.id} href={att.url} target="_blank" rel="noreferrer" className="block mt-1.5">
                          <img
                            src={att.url}
                            alt={att.name}
                            referrerPolicy="no-referrer"
                            className="max-h-36 rounded object-cover"
                          />
                        </a>
                      ) : (
                        <a
                          key={att.id}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`mt-1 flex items-center gap-1 underline text-[11px] ${
                            mine ? 'text-white' : 'text-blue-700'
                          }`}
                        >
                          <FileText className="w-3 h-3" />
                          <span>{att.name}</span>
                        </a>
                      )
                    )}
                  </div>
                </div>
              );
            })}
            {agentTyping && <p className="text-[11px] text-slate-500 italic">{agentTyping} is typing...</p>}
            <div ref={endRef} />
          </div>

          {ticket.status === 'resolved' ? (
            <div className="border-t border-slate-200 bg-white p-4 space-y-3">
              {typeof ticket.csatScore === 'number' ? (
                <div className="text-center space-y-2 py-2">
                  <p className="text-xs font-semibold text-slate-900">Thank you for your feedback!</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    You rated this conversation {ticket.csatScore}/5.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTicket(null);
                      setMessages([]);
                      setCustomerToken(null);
                    }}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    Start a new conversation
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitCsat} className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">
                    Conversation resolved — how was your support experience?
                  </p>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setCsatScore(num)}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            num <= csatScore ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="text-xs text-slate-500 ml-2 tabular-nums">{csatScore}/5</span>
                  </div>
                  <input
                    type="text"
                    value={csatFeedback}
                    onChange={(e) => setCsatFeedback(e.target.value)}
                    placeholder="Optional feedback..."
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={csatSubmitting}
                    style={{ backgroundColor: accent }}
                    className="w-full py-2 text-xs font-medium text-white rounded-lg cursor-pointer"
                  >
                    {csatSubmitting ? 'Submitting...' : 'Submit Rating'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="border-t border-slate-200 bg-white p-3 space-y-2">
              {replyAttachments.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {replyAttachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-[11px] text-slate-700"
                    >
                      <span className="truncate max-w-[100px]">{att.name}</span>
                      <button
                        type="button"
                        onClick={() => setReplyAttachments((p) => p.filter((a) => a.id !== att.id))}
                        className="cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <form onSubmit={handleSendReply} className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf,.txt,.csv,.doc,.docx"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploading(true);
                    try {
                      const att = await uploadFile(file);
                      setReplyAttachments((p) => [...p, att]);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="p-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                </button>
                <input
                  type="text"
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={sending || uploading || (!replyBody.trim() && replyAttachments.length === 0)}
                  style={{ backgroundColor: accent }}
                  className="p-2 text-white rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
};
