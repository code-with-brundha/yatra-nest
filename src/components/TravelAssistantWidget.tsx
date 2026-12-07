import React, { useEffect, useState } from 'react';
import { Bot, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { listPublishedDestinations } from '../services/destinationService';
import { listPublicAvailablePackages } from '../services/packageService';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export const TravelAssistantWidget: React.FC = () => {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [catalogSummary, setCatalogSummary] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! Ask me about Karnataka and India destinations, best travel seasons, or comparing Standard, Premium, and Luxury YatraNest packages.',
    },
  ]);

  const whatsappRaw = (import.meta.env.VITE_WHATSAPP_BUSINESS_PHONE || '').replace(/[^\d]/g, '');
  const whatsappUrl = whatsappRaw
    ? `https://wa.me/${whatsappRaw}?text=${encodeURIComponent(
        'Hello YatraNest! I would like help planning a travel package.'
      )}`
    : '';

  useEffect(() => {
    if (!open || catalogSummary) return;
    Promise.all([
      listPublishedDestinations().catch(() => []),
      listPublicAvailablePackages().catch(() => []),
    ])
      .then(([dests, pkgs]) => {
        const destLine = dests
          .slice(0, 10)
          .map((d) => `${d.destinationName} (${d.stateName}, best time: ${d.bestTimeToVisit})`)
          .join('; ');
        const pkgLine = pkgs
          .slice(0, 12)
          .map(
            (p) =>
              `${p.packageName} [${p.tier}] for ${p.destinationName} (${p.pricing.basePrice ? `from INR ${p.pricing.basePrice}` : 'price on request'})`
          )
          .join('; ');
        setCatalogSummary(`Destinations: ${destLine}\nPackages: ${pkgLine}`);
      })
      .catch(() => undefined);
  }, [open, catalogSummary]);

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    const promptText = input.trim();
    if (!promptText || sending) return;

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: promptText,
    };
    const nextMessages = [...messages, userTurn];
    setMessages(nextMessages);
    setInput('');
    setErrorMessage('');
    setSending(true);

    try {
      const res = await fetch('/api/ai/travel-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: promptText,
          language,
          history: nextMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          contextSummary: catalogSummary,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; message?: string };
      if (!res.ok || !data.reply) {
        setErrorMessage(
          data.message || 'Unable to get a response from the travel assistant right now.'
        );
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: data.reply || '',
          },
        ]);
      }
    } catch {
      setErrorMessage('Network error contacting the travel assistant.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5">
      {open && (
        <div
          role="dialog"
          aria-label={t('assistant.title', 'YatraNest Travel Assistant')}
          className="w-[calc(100vw-2.5rem)] sm:w-96 max-h-[75vh] bg-[#FFF9EF] rounded-2xl shadow-2xl border border-[#174C3C]/20 flex flex-col overflow-hidden"
        >
          <div className="bg-[#174C3C] text-[#FFF9EF] px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold leading-tight">
                  {t('assistant.title', 'YatraNest Travel Assistant')}
                </h2>
                <p className="text-[11px] text-[#FFF9EF]/75">
                  English · ಕನ್ನಡ · हिन्दी travel guide
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close travel assistant"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FFF9EF]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#174C3C] text-[#FFF9EF]'
                      : 'bg-white text-[#252B29] border border-[#174C3C]/10'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {sending && (
              <div className="text-xs text-[#525B58] italic">Thinking about your trip...</div>
            )}
            {errorMessage && (
              <div className="rounded-xl bg-[#FCEEE6] border border-[#C96F48]/30 px-3 py-2 text-xs text-[#8E3F20]">
                {errorMessage}
              </div>
            )}
          </div>

          {whatsappUrl && (
            <div className="px-4 py-2 bg-[#F7EFE2] border-t border-[#174C3C]/10 flex items-center justify-between text-xs">
              <span className="text-[#525B58]">Prefer WhatsApp chat?</span>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#174C3C] hover:text-[#E98B32]"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="p-3 bg-white border-t border-[#174C3C]/10 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(
                'assistant.placeholder',
                'Ask about Kodagu, Hampi, packages, best seasons...'
              )}
              className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label={t('assistant.send', 'Send')}
              className="px-3.5 py-2 rounded-xl bg-[#E98B32] text-[#252B29] font-semibold text-xs sm:text-sm hover:bg-[#D47822] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      <div className="flex items-center gap-2">
        {whatsappUrl && !open && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#25D366] text-[#0E291B] font-semibold text-xs shadow-lg hover:brightness-95 transition-all"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Open YatraNest Travel Assistant"
          className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#174C3C] text-[#FFF9EF] font-semibold text-xs sm:text-sm shadow-xl border border-[#E98B32]/40 hover:bg-[#10372B] transition-all cursor-pointer"
        >
          <Bot className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
          <span>{open ? 'Hide Assistant' : 'Travel Assistant'}</span>
        </button>
      </div>
    </div>
  );
};
