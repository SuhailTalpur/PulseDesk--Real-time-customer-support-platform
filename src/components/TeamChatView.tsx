import React, { useEffect, useRef, useState } from 'react';
import { FileText, Paperclip, Send, X } from 'lucide-react';
import { api } from '../lib/api';
import { usePulseStore } from '../store/usePulseStore';
import { Attachment, Organization } from '../types';

interface TeamChatViewProps {
  org: Organization;
}

export const TeamChatView: React.FC<TeamChatViewProps> = ({ org }) => {
  const { user, teamMessages, sendTeamMessage } = usePulseStore();
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [teamMessages.length, org.id]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      setAttachments((prev) => [...prev, res.data.attachment]);
    } catch {
      setError('Failed to upload file.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() && attachments.length === 0) return;
    setSending(true);
    setError(null);
    try {
      await sendTeamMessage(org.id, { body: body.trim(), attachments });
      setBody('');
      setAttachments([]);
    } catch {
      setError('Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-170px)] min-h-[520px]">
      {/* Chat Pane */}
      <div className="lg:col-span-9 flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Team Collaboration Channel</h2>
            <p className="text-xs text-slate-500">Internal discussions for {org.name}</p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {org.members.filter((m) => m.online).length} of {org.members.length} online
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50">
          {teamMessages.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              No internal messages yet. Start a live discussion with your team.
            </div>
          ) : (
            teamMessages.map((msg) => {
              const mine = msg.senderId === user?.id;
              return (
                <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1 px-1">
                    <span className="font-medium text-slate-700">{msg.senderName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{msg.senderRole}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div
                    className={`max-w-[78%] rounded-xl px-4 py-2.5 text-sm border ${
                      mine
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}
                    {msg.attachments.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {msg.attachments.map((att) =>
                          att.mimeType.startsWith('image/') ? (
                            <a key={att.id} href={att.url} target="_blank" rel="noreferrer" className="block">
                              <img
                                src={att.url}
                                alt={att.name}
                                referrerPolicy="no-referrer"
                                className="max-h-48 rounded-lg object-cover"
                              />
                            </a>
                          ) : (
                            <a
                              key={att.id}
                              href={att.url}
                              target="_blank"
                              rel="noreferrer"
                              className={`flex items-center gap-1.5 text-xs underline ${
                                mine ? 'text-white' : 'text-blue-700'
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>{att.name}</span>
                            </a>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-slate-200 bg-white p-4">
          {error && (
            <div className="mb-2 text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg">
              {error}
            </div>
          )}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700"
                >
                  <span className="truncate max-w-[150px]">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                    className="cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <form onSubmit={handleSend} className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              onChange={handleFile}
              className="hidden"
              accept="image/*,.pdf,.txt,.csv,.doc,.docx"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="p-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Message your support team..."
              className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={sending || uploading || (!body.trim() && attachments.length === 0)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>

      {/* Members Sidebar */}
      <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
        <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
          Team Members ({org.members.length})
        </h3>
        <div className="mt-3 space-y-2 overflow-y-auto">
          {org.members.map((m) => (
            <div key={m.userId} className="flex items-center justify-between gap-2 py-1.5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 truncate">{m.name}</p>
                <p className="text-[11px] text-slate-500 capitalize">{m.role}</p>
              </div>
              <span
                className={`text-[11px] font-medium shrink-0 ${
                  m.online ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {m.online ? 'Online' : 'Offline'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
