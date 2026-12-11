import React, { useState } from 'react';
import { Mail, Phone, MapPin, ArrowUp, Linkedin, Youtube } from 'lucide-react';
import { inquiriesAPI } from '../services/api';
import { trackLead } from '../utils/googleTag';

const SOCIAL_LINKS = {
    youtube: import.meta.env.VITE_SOCIAL_YOUTUBE_URL || 'https://youtube.com',
    linkedin: import.meta.env.VITE_SOCIAL_LINKEDIN_URL
};

const LandlineIcon = ({ size = 13, className = '' }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
    >
        <path d="M2 10.5C2 7 6.5 5 12 5s10 2 10 5.5v.5a1.5 1.5 0 0 1-1.5 1.5h-2A1.5 1.5 0 0 1 17 11v-1a10 10 0 0 0-10 0v1a1.5 1.5 0 0 1-1.5 1.5h-2A1.5 1.5 0 0 1 2 11v-.5Z" />
        <path d="M7 12.5 5 19a1.5 1.5 0 0 0 1.4 2h11.2A1.5 1.5 0 0 0 19 19l-2-6.5" />
        <circle cx="12" cy="16.5" r="2" />
    </svg>
);

const WhatsAppIcon = ({ size = 12, className = '' }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        className={className}
        aria-hidden="true"
    >
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.888-.788-1.489-1.761-1.663-2.06-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
);

const OFFICES = [
    {
        title: 'Corporate Office (Chennai)',
        address: 'No 8, MCN Nagar Extension, Thoraipakkam, Chennai - 97. Tamilnadu, India',
        phones: [
            { number: '+91 44-45561113', type: 'landline', whatsapp: false },
            { number: '+91 8807436688', type: 'call', whatsapp: true }
        ],
        email: 'fm@adroitdesigns.in'
    },
    {
        title: 'Branch Office 1 (Bengaluru)',
        address: 'SFD, P DOT G EMERALD, 16th A Cross Rd, Karuna Nagar, Electronic City Phase I, Doddathoguru, Bengaluru - 560100, Karnataka, India',
        phones: [
            { number: '+91 -080-41649813', type: 'landline', whatsapp: false },
            { number: '+91 8807436688', type: 'call', whatsapp: true }
        ],
        email: 'fm@adroitdesigns.in'
    }
];

const Footer = ({ setPage, setProjectDivision }) => {
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        email: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitMessage, setSubmitMessage] = useState('');

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.name || !formData.phone || !formData.email) {
            setSubmitMessage('Please fill in all fields');
            return;
        }

        setIsSubmitting(true);
        setSubmitMessage('');

        try {
            const response = await inquiriesAPI.create({
                name: formData.name,
                phone: formData.phone,
                email: formData.email,
                subject: 'Quick Enquiry from Footer',
                message: 'Quick enquiry submitted from footer',
                type: 'enquiry'
            });

            if (response.success) {
                trackLead({
                    lead_source: 'footer_quick_enquiry',
                    page_path: window.location.pathname,
                });
                setSubmitMessage('✓ Thank you! We will get back to you soon.');
                setFormData({ name: '', phone: '', email: '' });
                setTimeout(() => setSubmitMessage(''), 3000);
            }
        } catch (error) {
            console.error('Failed to submit inquiry:', error);
            setSubmitMessage('✗ Failed to submit. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <footer className="bg-[#050505] text-white pt-16 md:pt-24 pb-10 md:pb-12 px-6 md:px-12 border-t border-white/5 cursor-default relative">
            <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12 mb-12 md:mb-16 place-items-center md:place-items-start">

                {/* QUICK LINKS */}
                <div>
                    <h4 className="text-[#C5A059] text-xs font-bold uppercase tracking-[0.2em] mb-6 md:mb-8 font-sans">Quick Links</h4>
                    <ul className="space-y-4 text-xs tracking-widest text-white/60 font-light font-sans uppercase">
                        <li className="hover:text-[#C5A059] transition-colors cursor-pointer" onClick={() => { setPage('Projects'); setProjectDivision && setProjectDivision('ARCHITECTURE'); }}>Architecture Projects</li>
                        <li className="hover:text-[#C5A059] transition-colors cursor-pointer" onClick={() => { setPage('Projects'); setProjectDivision && setProjectDivision('INTERIOR'); }}>Interiors Projects</li>
                        <li className="hover:text-[#C5A059] transition-colors cursor-pointer" onClick={() => { setPage('Projects'); setProjectDivision && setProjectDivision('ONGOING'); }}>Ongoing Projects</li>
                        <li className="hover:text-[#C5A059] transition-colors cursor-pointer" onClick={() => setPage('Shop')}>Shop</li>
                    </ul>
                </div>

                {/* QUICK ENQUIRY */}
                <div className="w-full max-w-sm bg-[#0f0f0f] p-6 rounded-lg border border-[#C5A059]/20">
                    <h4 className="text-[#C5A059] text-sm font-bold uppercase tracking-[0.2em] mb-4 font-sans">Get in Touch</h4>
                    <p className="text-sm leading-relaxed text-white/75 mb-6 font-sans font-medium">
                        Let us know your project needs. We'll respond within 24 hours.
                    </p>
                    <form className="space-y-3" onSubmit={handleSubmit}>
                        <input
                            type="text"
                            name="name"
                            placeholder="Full Name"
                            value={formData.name || ''}
                            onChange={handleInputChange}
                            className="w-full bg-white px-3 py-3 text-sm text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#C5A059] rounded-sm transition-all"
                            required
                        />
                        <input
                            type="tel"
                            name="phone"
                            placeholder="Phone Number"
                            value={formData.phone || ''}
                            onChange={handleInputChange}
                            className="w-full bg-white px-3 py-3 text-sm text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#C5A059] rounded-sm transition-all"
                            required
                        />
                        <input
                            type="email"
                            name="email"
                            placeholder="Email Address"
                            value={formData.email || ''}
                            onChange={handleInputChange}
                            className="w-full bg-white px-3 py-3 text-sm text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#C5A059] rounded-sm transition-all"
                            required
                        />
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full bg-[#C5A059] text-white py-3 text-sm font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-sm"
                        >
                            {isSubmitting ? 'Submitting...' : 'Send Inquiry'}
                        </button>
                        {submitMessage && (
                            <p className="text-sm text-center mt-2 font-medium" style={{ color: submitMessage.includes('✓') ? '#10b981' : '#ef4444' }}>
                                {submitMessage}
                            </p>
                        )}
                    </form>
                </div>

                {/* CONTACT US */}
                <div className="w-full max-w-md md:max-w-none">
                    <h4 className="text-[#C5A059] text-xs font-bold uppercase tracking-[0.2em] mb-8 font-sans">Contact Us</h4>
                    <div className="space-y-4">
                        {OFFICES.map((office, idx) => (
                            <div key={idx} className="space-y-1">
                                <p className="text-[10px] text-[#C5A059]/90 font-bold uppercase tracking-[0.18em]">
                                    {office.title}
                                </p>
                                <p className="text-[11px] leading-relaxed text-white/80 font-sans tracking-wide">
                                    {office.address}
                                </p>
                                {office.phones.map((phone, pIdx) => (
                                    <p key={pIdx} className="flex items-center gap-2 text-[11px] text-white/60 font-sans tracking-wide">
                                        {phone.type === 'landline' ? (
                                            <LandlineIcon size={13} className="text-[#C5A059] shrink-0" />
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 shrink-0">
                                                <Phone size={12} className="text-[#C5A059]" />
                                                {phone.whatsapp && (
                                                    <a
                                                        href={`https://wa.me/${phone.number.replace(/\D/g, '')}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        aria-label={`WhatsApp ${phone.number}`}
                                                        title={`WhatsApp ${phone.number}`}
                                                        className="inline-flex items-center text-[#C5A059] hover:text-[#25D366] transition-colors"
                                                    >
                                                        <WhatsAppIcon size={12} />
                                                    </a>
                                                )}
                                            </span>
                                        )}
                                        <span>{phone.number}</span>
                                    </p>
                                ))}
                                <p className="flex items-center gap-2 text-[11px] text-white/60 font-sans tracking-wide break-words">
                                    <Mail size={12} className="text-[#C5A059] shrink-0" />
                                    <span>{office.email}</span>
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* BOTTOM BAR */}
            <div className="max-w-6xl mx-auto pt-10 md:pt-12 border-t border-white/10 flex flex-col items-center gap-8 md:gap-6 relative text-center">

                {/* Copyright */}
                <div className="flex items-center gap-4 text-center flex-col md:flex-row">
                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-full border-2 border-[#C5A059] flex items-center justify-center overflow-hidden">
                        <img src="/logo.png" alt="Adroit Design Logo" className="w-full h-full object-contain p-1.5" />
                    </div>
                    <p className="text-[9px] lg:text-xs uppercase tracking-[0.2em] md:tracking-[0.3em] text-white/40 font-bold font-sans max-w-[250px] md:max-w-none">
                        © 2026 ADROIT DESIGN INDIA PRIVATE LIMITED
                    </p>
                </div>

                {/* Social Icons */}
                <div className="flex gap-4">
                    {[
                        { icon: Linkedin, url: SOCIAL_LINKS.linkedin },
                        { icon: Youtube, url: SOCIAL_LINKS.youtube }
                    ]
                        .filter((item) => item.url)
                        .map((item, idx) => (
                            <a
                                key={idx}
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-10 h-10 rounded-full bg-[#C5A059] flex items-center justify-center text-white hover:bg-white hover:text-black transition-all cursor-pointer"
                            >
                                <item.icon size={18} fill="currentColor" className="opacity-90" />
                            </a>
                        ))}
                </div>

                {/* Back to top button */}
                <div
                    onClick={scrollToTop}
                    className="static md:absolute md:-right-4 md:-top-6 bg-[#C5A059] text-black p-3 cursor-pointer hover:bg-white transition-colors shadow-xl rounded-sm"
                >
                    <ArrowUp size={20} />
                </div>
            </div>

        </footer>
    );
};

export default Footer;
