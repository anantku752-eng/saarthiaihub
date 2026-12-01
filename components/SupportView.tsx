import React, { useState } from 'react';
import { 
  HelpCircle, 
  MessageSquare, 
  Phone, 
  ChevronDown, 
  ChevronUp, 
  Send, 
  Sparkles, 
  ShieldCheck, 
  ArrowRight,
  LifeBuoy,
  MessageCircle,
  FileText,
  Loader2,
  MapPin,
  ExternalLink,
  PhoneCall,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Headphones,
  Search,
  Check,
  Tag
} from 'lucide-react';
import { geminiService } from '../services/geminiService';

interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  priority: 'Urgent' | 'Standard' | 'Low';
  description: string;
  status: 'Open' | 'In Review' | 'Resolved';
  createdAt: string;
}

const FAQS = [
  {
    category: 'Bookings & 0% Commission',
    items: [
      { q: "How does the 0% commission model work?", a: "Unlike other aggregator apps that take 20% to 30% cuts from artisans, Saarthi charges 0% commission from workers. Skilled tradespeople take home 100% of their customer fee." },
      { q: "Is there any convenience fee or subscription for customers?", a: "Customer bookings include a transparent, flat ₹50 convenience fee per order. This covers UIDAI DigiLocker verification, real-time GPS tracking, and insurance protection, while workers still take home 100% of their base fee with 0% commission deduction. There are zero customer subscriptions." },
      { q: "Can I cancel a booking?", a: "Yes, you can cancel before the technician starts work without penalty. If an artisan is en route, you can call them directly via the app." }
    ]
  },
  {
    category: 'Verification & Safety',
    items: [
      { q: "How do you verify technicians?", a: "Every Promate Pro technician undergoes biometric UIDAI Aadhaar Verhoeff checksum validation and NSDL PAN verification. You can view their official Digital Trade Passport and QR code on their profile." },
      { q: "What is the 4-digit OTP for?", a: "When your assigned artisan arrives at your doorstep, you provide the 4-digit OTP generated in your app. This ensures verified arrival and prevents impersonation." }
    ]
  },
  {
    category: 'Payments & Dual Marking',
    items: [
      { q: "How does dual payment marking work?", a: "After work is completed, either party can mark payment. The customer can tap 'Customer: Mark Paid' after sending UPI or cash, and the worker confirms with 'Pro: Confirm Received'. When both confirm, it becomes '100% Mutually Verified'." },
      { q: "Can I pay via cash or UPI QR?", a: "Yes, you can scan the technician's dynamic UPI QR code on site or pay cash directly. 100% goes directly to the worker." }
    ]
  },
  {
    category: 'Municipal Swachhata & Dump Trucks',
    items: [
      { q: "How does the 500m Dump Truck Geofence work?", a: "The live GPS tracker monitors municipal garbage compactor trucks in your ward. When a truck enters within 500 meters of your saved location, you receive a browser toast & sound notification so you can keep wet and dry bins ready." }
    ]
  }
];

const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'SRTH-TCK-9941',
    subject: 'Pipeline sealing verification query',
    category: 'Plumbing Service',
    priority: 'Standard',
    description: 'Requested check on copper pipe pressure test warranty.',
    status: 'In Review',
    createdAt: 'Today, 10:15 AM'
  }
];

const SupportView: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [faqSearch, setFaqSearch] = useState<string>('');
  
  // AI Support Desk state
  const [aiQuery, setAiQuery] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Tickets state
  const [tickets, setTickets] = useState<SupportTicket[]>(INITIAL_TICKETS);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Payment & Billing');
  const [ticketPriority, setTicketPriority] = useState<'Urgent' | 'Standard' | 'Low'>('Standard');
  const [ticketDescription, setTicketDescription] = useState('');
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [ticketSuccessToast, setTicketSuccessToast] = useState<string | null>(null);

  // Callback request state
  const [callbackPhone, setCallbackPhone] = useState('+91 98201 11223');
  const [callbackRequested, setCallbackRequested] = useState(false);
  const [callbackCountdown, setCallbackCountdown] = useState(120);

  const handleAiAsk = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!aiQuery.trim()) return;
    setIsAiLoading(true);
    try {
      const answer = await geminiService.getSupportAnswer(aiQuery);
      setAiAnswer(answer);
    } catch {
      setAiAnswer("Saarthi 24x7 desk is active. Technicians undergo Aadhaar/PAN KYC. A transparent ₹50 convenience fee covers live tracking and safety, while workers keep 100% of their earnings with zero commission cuts.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketDescription.trim()) return;

    setIsSubmittingTicket(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: ticketSubject,
          category: ticketCategory,
          priority: ticketPriority,
          description: ticketDescription,
          userRole: 'customer'
        })
      });
      const data = await res.json();
      const newTicket: SupportTicket = {
        id: data.ticket?.id || `SRTH-TCK-${Math.floor(1000 + Math.random() * 9000)}`,
        subject: ticketSubject,
        category: ticketCategory,
        priority: ticketPriority,
        description: ticketDescription,
        status: 'Open',
        createdAt: 'Just now'
      };

      setTickets([newTicket, ...tickets]);
      setTicketSubject('');
      setTicketDescription('');
      setTicketSuccessToast(`✓ Support Ticket #${newTicket.id} created! Priority escalation active.`);
      setTimeout(() => setTicketSuccessToast(null), 5000);
    } catch {
      const fallbackTicket: SupportTicket = {
        id: `SRTH-TCK-${Math.floor(1000 + Math.random() * 9000)}`,
        subject: ticketSubject,
        category: ticketCategory,
        priority: ticketPriority,
        description: ticketDescription,
        status: 'Open',
        createdAt: 'Just now'
      };
      setTickets([fallbackTicket, ...tickets]);
      setTicketSubject('');
      setTicketDescription('');
      setTicketSuccessToast(`✓ Support Ticket #${fallbackTicket.id} logged locally!`);
      setTimeout(() => setTicketSuccessToast(null), 5000);
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleRequestCallback = () => {
    setCallbackRequested(true);
    setCallbackCountdown(120);
    const interval = setInterval(() => {
      setCallbackCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleOpenWhatsApp = () => {
    const text = encodeURIComponent("Hello Saarthi Support Team, I need assistance with my service booking.");
    window.open(`https://wa.me/919820111223?text=${text}`, '_blank');
  };

  const filteredFaqs = FAQS.map(cat => ({
    ...cat,
    items: cat.items.filter(item => 
      !faqSearch || 
      item.q.toLowerCase().includes(faqSearch.toLowerCase()) || 
      item.a.toLowerCase().includes(faqSearch.toLowerCase())
    )
  })).filter(cat => cat.items.length > 0);

  return (
    <div className="flex flex-col bg-slate-50 h-full animate-in fade-in duration-300 overflow-y-auto pb-24">
      
      {/* Header Banner */}
      <div className="p-6 bg-gradient-to-r from-[#0B2447] via-[#116D6E] to-[#0F172A] text-white relative shadow-md">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">
                24x7 Helpline
              </span>
              <span className="text-teal-200 text-xs font-bold">Fast-Track Resolution</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight">Help & Customer Support Hub</h1>
            <p className="text-xs text-slate-300 mt-1 max-w-md">
              Instant AI answers, live callback within 2 minutes, WhatsApp support, and formal ticket escalation.
            </p>
          </div>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              ← Back
            </button>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto w-full p-4 space-y-5">
        
        {/* Quick Contact Action Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Toll Free Call */}
          <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
              <Headphones size={20} />
            </div>
            <div>
              <h4 className="text-xs font-black uppercase text-slate-900 tracking-wider">Toll-Free Helpline</h4>
              <p className="text-sm font-black font-mono text-blue-700 mt-0.5">1800-120-SAARTHI</p>
              <span className="text-[10px] text-slate-500 block">Available 24 hours in 8 languages</span>
            </div>
            <a
              href="tel:18001207227"
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95 shadow-xs block text-center"
            >
              <PhoneCall size={13} className="inline mr-1" /> Call Helpline
            </a>
          </div>

          {/* Instant Callback within 2 Mins */}
          <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
              <PhoneCall size={20} />
            </div>
            <div>
              <h4 className="text-xs font-black uppercase text-slate-900 tracking-wider">Instant 2-Min Callback</h4>
              <p className="text-[11px] text-slate-600 font-medium mt-0.5">Enter phone & supervisor will ring you</p>
              <input
                type="text"
                value={callbackPhone}
                onChange={(e) => setCallbackPhone(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold text-slate-800 outline-none mt-1"
              />
            </div>
            <button
              type="button"
              onClick={handleRequestCallback}
              disabled={callbackRequested && callbackCountdown > 0}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95 shadow-xs cursor-pointer disabled:opacity-60"
            >
              {callbackRequested && callbackCountdown > 0 ? (
                <span>Calling in {callbackCountdown}s...</span>
              ) : (
                <span>Request Callback</span>
              )}
            </button>
          </div>

          {/* WhatsApp Chat Support */}
          <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-green-50 text-green-700 flex items-center justify-center font-bold">
              <MessageCircle size={20} />
            </div>
            <div>
              <h4 className="text-xs font-black uppercase text-slate-900 tracking-wider">WhatsApp Live Chat</h4>
              <p className="text-[11px] text-slate-600 font-medium mt-0.5">Chat directly with priority support officer</p>
              <span className="text-[10px] text-emerald-700 font-bold block mt-1">Average reply time: &lt; 3 mins</span>
            </div>
            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="w-full py-2 bg-[#25D366] hover:bg-green-600 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95 shadow-xs cursor-pointer"
            >
              <MessageCircle size={13} />
              <span>Chat on WhatsApp</span>
            </button>
          </div>
        </div>

        {/* AI Support Instant Answer Box */}
        <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center font-bold">
              <Sparkles size={16} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Ask Saarthi AI Support Bot</h3>
              <p className="text-[11px] text-slate-500">Instant answers about KYC, refunds, convenience fees, and tracking</p>
            </div>
          </div>

          <form onSubmit={handleAiAsk} className="flex gap-2">
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="e.g., How do I get refund or how does 0% commission work?"
              className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={isAiLoading || !aiQuery.trim()}
              className="px-4 py-2.5 bg-[#0B2447] hover:bg-slate-800 active:scale-95 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            >
              {isAiLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              <span>Ask</span>
            </button>
          </form>

          {aiAnswer && (
            <div className="p-3.5 bg-amber-50/80 rounded-2xl border border-amber-200 text-xs text-amber-950 space-y-1.5 animate-in fade-in duration-200">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">AI Resolution:</span>
              <p className="leading-relaxed">{aiAnswer}</p>
            </div>
          )}
        </div>

        {/* Create Support Ticket & Ticket Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Ticket Submission Form */}
          <div className="p-5 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
              <FileText size={17} className="text-blue-600" />
              <h3 className="text-sm font-black text-slate-900">Raise a Support Ticket</h3>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-3">
              <div>
                <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Issue Subject</label>
                <input
                  type="text"
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="e.g., Technician arrived late or fee dispute"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Category</label>
                  <select
                    value={ticketCategory}
                    onChange={(e) => setTicketCategory(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none"
                  >
                    <option value="Payment & Billing">Payment & Billing</option>
                    <option value="Work Quality & Warranty">Work Quality & Warranty</option>
                    <option value="Technician Conduct">Technician Conduct</option>
                    <option value="Civic Hazard Escalation">Civic Hazard Escalation</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Priority</label>
                  <select
                    value={ticketPriority}
                    onChange={(e) => setTicketPriority(e.target.value as any)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none"
                  >
                    <option value="Standard">Standard (4h SLA)</option>
                    <option value="Urgent">🚨 Urgent (1h SLA)</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Detailed Description</label>
                <textarea
                  rows={3}
                  value={ticketDescription}
                  onChange={(e) => setTicketDescription(e.target.value)}
                  placeholder="Explain the problem in detail with booking reference or address..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingTicket}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isSubmittingTicket ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>Submit Official Ticket</span>
              </button>
            </form>

            {ticketSuccessToast && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-1.5 animate-in fade-in duration-200">
                <CheckCircle2 size={14} className="text-emerald-600 flex-shrink-0" />
                <span>{ticketSuccessToast}</span>
              </div>
            )}
          </div>

          {/* Your Support Tickets Ledger */}
          <div className="p-5 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <Clock size={17} className="text-slate-600" />
                <h3 className="text-sm font-black text-slate-900">Your Tickets Ledger ({tickets.length})</h3>
              </div>
              <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                Active Tracking
              </span>
            </div>

            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {tickets.map(t => (
                <div key={t.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-blue-700 text-[11px]">{t.id}</span>
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                      t.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                    }`}>
                      {t.status}
                    </span>
                  </div>
                  <h4 className="font-extrabold text-slate-900">{t.subject}</h4>
                  <p className="text-[11px] text-slate-600 line-clamp-2">{t.description}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200/60">
                    <span>{t.category}</span>
                    <span>{t.createdAt}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Searchable FAQ Accordion */}
        <div className="p-5 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <HelpCircle size={18} className="text-blue-600" />
              <h3 className="text-sm font-black text-slate-900">Frequently Asked Questions</h3>
            </div>

            <div className="relative w-full sm:w-64">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                placeholder="Search FAQs (e.g. fees, refund, OTP)..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            {filteredFaqs.map((cat, cIdx) => (
              <div key={cIdx} className="space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  {cat.category}
                </span>

                <div className="space-y-1.5">
                  {cat.items.map((item, iIdx) => {
                    const key = `${cIdx}-${iIdx}`;
                    const isOpen = openFaq === key;
                    return (
                      <div
                        key={key}
                        className="border border-slate-200/90 rounded-2xl overflow-hidden bg-slate-50/50 transition-all"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : key)}
                          className="w-full p-3 text-left font-bold text-xs text-slate-900 flex items-center justify-between gap-2 hover:bg-slate-100/70 transition-all cursor-pointer"
                        >
                          <span>{item.q}</span>
                          {isOpen ? <ChevronUp size={15} className="text-slate-500 flex-shrink-0" /> : <ChevronDown size={15} className="text-slate-400 flex-shrink-0" />}
                        </button>
                        {isOpen && (
                          <div className="p-3 pt-0 text-xs text-slate-600 leading-relaxed bg-white border-t border-slate-100">
                            {item.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default SupportView;
