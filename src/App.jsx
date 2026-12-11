/* eslint-disable */
import React, { useState, useEffect, useRef, Suspense } from 'react';
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from 'framer-motion';
import { Menu } from 'lucide-react';
import Lenis from 'lenis';

// Import local images for services
import ARCHITECTURALDESIGN from '/assets/ARCHITECTURALDESIGN.jpg';
import TURNKEYINTERIORFITOUT from '/assets/TURNKEYINTERIORFIT-OUT.jpg';
import PROJECTMANAGEMENT from '/assets/PROJECTMANAGEMENT.jpg';
import BUILDINGMANAGEMENTSERVICES from '/assets/BUILDINGMANAGEMENTSERVICES.jpg';
import CIVILPEBCONSTRUCTION from '/assets/CIVIL&PEBCONSTRUCTION.jpg';

// --- Lazy Page Imports (Code Splitting) ---
const Home = React.lazy(() => import('./Home'));
const ProjectsPage = React.lazy(() => import('./ProjectsPage'));
const ServicesPage = React.lazy(() => import('./ServicesPage'));
const ServiceDetailPage = React.lazy(() => import('./ServiceDetailPage'));
const AboutPage = React.lazy(() => import('./AboutPage'));
const ContactPage = React.lazy(() => import('./ContactPage'));
const ContactThanksPage = React.lazy(() => import('./ContactThanksPage'));
const CareersPage = React.lazy(() => import('./CareersPage'));
const LandingPageRenderer = React.lazy(() => import('./components/lp/LandingPageRenderer'));

// --- Lazy Shop Imports ---
const ShopPage = React.lazy(() => import('./shop/ShopPage'));
const ProductDetail = React.lazy(() => import('./shop/ProductDetail'));
const CheckoutPage = React.lazy(() => import('./shop/CheckoutPage'));
import CartDrawer from './shop/CartDrawer';
import { useCart } from './context/CartContext';
import { ShoppingBag } from 'lucide-react';

const SERVICES_QUICK_ACCESS = [
  {
    id: 1,
    title: 'Architectural Design',
    subtitle: 'Built Environments',
    image: ARCHITECTURALDESIGN,
    sections: [
      'Residential Buildings - Individual Homes, Villas, Apartments, Beach Houses, Group Housing, Land Layouts.',
      'Commercial Buildings - IT Parks, Office Buildings, Shopping Complex, Community Halls, Showrooms, Retail Outlets and Commercial Buildings.',
      'Factory Buildings - Plant Offices, Manufacturing Units, Warehouses, Processing Units and Cold Storages.',
      'Hospitality Buildings - Star Rated Hotels, Motels, Restaurants, Clubs, Resorts and Service Apartments.',
      'Institutional Buildings - Schools, Colleges, Hostels, University Campus, Public Buildings, Trade Centres, Churches and Pilgrimage Centres.',
      'Healthcare Buildings - Multi Specialty Hospitals, Nursing Home and Specialty Clinics, Rehabilitation Centres, Spa.',
      'Land Layouts Design - Agricultural Farm Layouts, Plot Layouts and Land Zoning.',
    ],
  },
  {
    id: 2,
    title: 'Interior Design',
    subtitle: 'Spatial Experience',
    image: 'https://images.unsplash.com/photo-1519710164239-da123dc03ef4', // Keeping this as it's the interior design placeholder
    sections: [
      'Corporate Offices, IT and ITES Offices, Commercial Offices, Factory Offices.',
      'Data Centres, Food Courts, Hospitals, Hotels, Restaurants, Banquet Halls.',
      'Showrooms, Retail Outlets, Boutiques, Bars, Clubs.',
      'Home and Villas, Service Apartments.',
    ],
  },
  {
    id: 3,
    title: 'Turnkey Interior Fit-Out',
    subtitle: 'Design to Delivery',
    image: TURNKEYINTERIORFITOUT,
    sections: [
      'Corporate Offices, IT and ITES Offices, Commercial Offices, Factory Offices.',
      'Data Centres, Food Courts, Hospitals, Hotels, Restaurants, Banquet Halls.',
      'Showrooms and Retail Outlets, Boutiques, Bars, Clubs.',
      'Home and Villas, Service Apartments.',
    ],
  },
  {
    id: 4,
    title: 'Civil & PEB Construction',
    subtitle: 'Structural Excellence',
    image: CIVILPEBCONSTRUCTION,
    sections: [
      'Green Rated Homes, Individual Villas, Apartments.',
      'Commercial Buildings, IT Parks, Schools and Colleges, Office Buildings.',
      'Industrial Buildings, Community Buildings, Public Buildings.',
    ],
  },
  {
    id: 5,
    title: 'Building Management Services',
    subtitle: 'Integrated Engineering',
    image: BUILDINGMANAGEMENTSERVICES,
    sections: [
      'MEP Design, Fire Fighting Design, Structural and Seismic Design, PEB Design.',
      'Heating, Ventilation and Air Conditioning Design.',
      'Networking Design, Security Systems, PA and AV Systems, Intelligent Buildings Design.',
    ],
  },
  {
    id: 6,
    title: 'Project Management',
    subtitle: 'End-to-End Control',
    image: PROJECTMANAGEMENT,
    sections: [
      'Complete ownership from concept to completion covering both civil and interior works.',
      'Design and Planning, Tendering and Vendor Selection, Project Monitoring and Execution Oversight.',
      'Quality assurance and on-time final handover.',
    ],
  },
];

const slugifyRoute = (value) => String(value || '')
  .toLowerCase()
  .replace(/&/g, 'and')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

const SERVICE_LOOKUP = Object.fromEntries(
  SERVICES_QUICK_ACCESS.map((service) => [slugifyRoute(service.title), service])
);

const PATH_TO_PAGE = {
  '/': 'Home',
  '/about': 'Profile',
  '/service': 'Services',
  '/services': 'Services',
  '/projects': 'Projects',
  '/insights': 'Insights',
  '/shop': 'Shop',
  '/careers': 'Careers',
  '/contact': 'Contact Us',
  '/contact/thanks': 'Contact Thanks',
};

const PAGE_TO_PATH = {
  Home: '/',
  Profile: '/about',
  Services: '/service',
  Projects: '/projects',
  Insights: '/insights',
  Shop: '/shop',
  Careers: '/careers',
  'Contact Us': '/contact',
  'Contact Thanks': '/contact/thanks',
};

const normalizePathname = (pathname) => {
  const trimmed = String(pathname || '').replace(/\/+$/, '');
  return trimmed || '/';
};

const readRouteState = () => {
  const pathname = normalizePathname(window.location.pathname);
  const searchParams = new URLSearchParams(window.location.search);
  const hash = (window.location.hash || '').toLowerCase();

  if (searchParams.get('mode') === 'admin') {
    return { page: 'Admin' };
  }

  if (pathname.startsWith('/p/')) {
    const slug = pathname.replace('/p/', '');
    return { page: 'LandingPage', slug };
  }

  if (hash === '#contact-enquiry') {
    return { page: 'Contact Us', contactSection: 'enquiry' };
  }

  if (hash.startsWith('#/shop/product/')) {
    const slug = hash.replace('#/shop/product/', '');
    return { page: 'Shop', selectedShopProduct: { slug, id: slug } };
  }

  if (pathname.startsWith('/shop/product/')) {
    const slug = pathname.replace('/shop/product/', '');
    return { page: 'Shop', selectedShopProduct: { slug, id: slug } };
  }

  if (pathname === '/shop/checkout') {
    return { page: 'Shop', isCheckout: true };
  }

  if (pathname.startsWith('/service/')) {
    const slug = pathname.replace('/service/', '');
    return { page: 'Services', selectedService: SERVICE_LOOKUP[slug] || null };
  }

  if (pathname.startsWith('/services/')) {
    const slug = pathname.replace('/services/', '');
    return { page: 'Services', selectedService: SERVICE_LOOKUP[slug] || null };
  }

  if (pathname === '/contact/thanks') {
    return { page: 'Contact Thanks' };
  }

  if (pathname === '/contact') {
    return { page: 'Contact Us', contactSection: searchParams.get('section') || 'enquiry' };
  }

  if (pathname === '/services') {
    const serviceSlug = searchParams.get('service');
    return {
      page: 'Services',
      selectedService: serviceSlug ? SERVICE_LOOKUP[serviceSlug] || null : null,
    };
  }

  if (pathname === '/service') {
    const serviceSlug = searchParams.get('service');
    return {
      page: 'Services',
      selectedService: serviceSlug ? SERVICE_LOOKUP[serviceSlug] || null : null,
    };
  }

  return { page: PATH_TO_PAGE[pathname] || 'Home' };
};

const buildRoutePath = ({ page, selectedService, selectedShopProduct, isCheckout, contactSection, slug }) => {
  if (page === 'Admin') {
    return '/?mode=admin';
  }

  if (page === 'LandingPage') {
    return `/p/${slug}`;
  }

  if (page === 'Shop') {
    if (isCheckout) return '/shop/checkout';
    if (selectedShopProduct?.slug || selectedShopProduct?.id) {
      const slug = selectedShopProduct.slug || selectedShopProduct.id;
      return `/shop/product/${slug}`;
    }
    return '/shop';
  }

  if (page === 'Services') {
    if (selectedService?.title) {
      return `/service/${slugifyRoute(selectedService.title)}`;
    }
    return '/service';
  }

  if (page === 'Contact Us') {
    return contactSection && contactSection !== 'enquiry'
      ? `/contact?section=${encodeURIComponent(contactSection)}`
      : '/contact';
  }

  if (page === 'Contact Thanks') return '/contact/thanks';

  if (page === 'Profile') return '/about';
  if (page === 'Projects') return '/projects';
  if (page === 'Insights') return '/insights';
  if (page === 'Careers') return '/careers';

  return PAGE_TO_PATH[page] || '/';
};

const getPageTitle = ({ page, selectedService, selectedShopProduct, isCheckout }) => {
  if (page === 'Profile') return 'About Us';
  if (page === 'Contact Us') return 'Contact Us';
  if (page === 'Contact Thanks') return 'Thank You';
  if (page === 'Projects') return 'Projects';
  if (page === 'Insights') return 'Insights';
  if (page === 'Careers') return 'Careers';
  if (page === 'Shop' && isCheckout) return 'Checkout';
  if (page === 'Shop' && (selectedShopProduct?.slug || selectedShopProduct?.id)) return 'Product Details';
  if (page === 'Services' && selectedService?.title) return selectedService.title;
  return page;
};

// --- Lazy Blog Imports ---
const BlogPage = React.lazy(() => import('./blog/BlogPage'));
const BlogPost = React.lazy(() => import('./blog/BlogPost'));

// --- Lazy Admin Imports ---
const Login = React.lazy(() => import('./admin/Login'));
const AdminLayout = React.lazy(() => import('./admin/AdminLayout'));
const Dashboard = React.lazy(() => import('./admin/Dashboard'));
const ProjectManager = React.lazy(() => import('./admin/ProjectManager'));
const BlogManager = React.lazy(() => import('./admin/BlogManager'));
const Inquiries = React.lazy(() => import('./admin/Inquiries'));
const ProductManager = React.lazy(() => import('./admin/shop/ProductManager'));
const OrderManager = React.lazy(() => import('./admin/shop/OrderManager'));
const LandingPagesManager = React.lazy(() => import('./admin/LandingPagesManager'));
const LandingPageLeads = React.lazy(() => import('./admin/LandingPageLeads'));
const LandingPageEditor = React.lazy(() => import('./admin/LandingPageEditor'));

// --- Always-loaded Component Imports ---
import Preloader from './components/Preloader';
import Navigation from './components/Navigation';
const AIChatbot = React.lazy(() => import('./components/AIChatbot'));
import Footer from './components/Footer';
import { trackPageView } from './utils/googleTag';

// --- Suspense Fallback ---
const PageLoader = () => (
  <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-[#C5A059] border-t-transparent rounded-full animate-spin" />
  </div>
);

// --- Main App Component ---
const App = () => {
  const [initialRoute] = useState(() => readRouteState());
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [loading, setLoading] = useState(() => {
    if (initialRoute.page !== 'Home') return false;
    try {
      if (sessionStorage.getItem('adroit_preloaded')) return false;
      sessionStorage.setItem('adroit_preloaded', '1');
    } catch {
      // ignore storage access errors
    }
    return true;
  });
  const [currentPage, setCurrentPage] = useState(initialRoute.page);
  const [landingPageSlug, setLandingPageSlug] = useState(initialRoute.slug || null);
  const [selectedService, setSelectedService] = useState(initialRoute.selectedService || null);
  const [isDesktopServicesOpen, setIsDesktopServicesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const servicesMenuCloseTimeoutRef = useRef(null);
  const [contactSection, setContactSection] = useState(initialRoute.contactSection || 'enquiry');

  // Handle Header Scroll Effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Blog State
  const [selectedPost, setSelectedPost] = useState(initialRoute.selectedPost || null);

  // Projects Division State (for footer quick links)
  const [projectDivision, setProjectDivision] = useState(null);

  // Shop State
  const [selectedShopProduct, setSelectedShopProduct] = useState(initialRoute.selectedShopProduct || null);
  const [isCheckout, setIsCheckout] = useState(Boolean(initialRoute.isCheckout));
  const { itemCount, setIsOpen: setCartOpen } = useCart();

  // Admin State
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [adminPage, setAdminPage] = useState('dashboard');

  // Scroll to top on page change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentPage, adminPage, selectedPost, selectedService, selectedShopProduct, isCheckout]);

  useEffect(() => {
    if (currentPage === 'Admin') return;

    // Skip smooth scroll on touch devices for better performance
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isTouch || prefersReducedMotion) return;

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      direction: 'vertical',
      gestureDirection: 'vertical',
      smooth: true,
      mouseMultiplier: 1,
      smoothTouch: false,
      touchMultiplier: 2,
      prevent: (node) => node.closest('[data-lenis-prevent]'),
    });

    // Expose globally so lightbox/modals can stop/start scroll
    window.__lenis = lenis;

    let rafId;
    function raf(time) {
      if (document.hidden) {
        rafId = requestAnimationFrame(raf);
        return;
      }
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      window.__lenis = null;
    };
  }, [currentPage]);

  useEffect(() => {
    const applyHashRoute = () => {
      const route = readRouteState();

      if (route.page === 'Admin') {
        setCurrentPage('Admin');
        return;
      }

      setCurrentPage(route.page);
      setSelectedService(route.selectedService || null);
      setSelectedShopProduct(route.selectedShopProduct || null);
      setSelectedPost(route.selectedPost || null);
      setIsCheckout(Boolean(route.isCheckout));
      setContactSection(route.contactSection || 'enquiry');
      
      if (route.page === 'LandingPage') {
        setLandingPageSlug(route.slug || null);
        window.__landingPageSlug = route.slug;
      } else {
        setLandingPageSlug(null);
      }

      window.setTimeout(() => window.scrollTo(0, 0), 0);
    };

    if (initialRoute.page === 'LandingPage') {
      window.__landingPageSlug = initialRoute.slug;
    }

    window.addEventListener('hashchange', applyHashRoute);
    window.addEventListener('popstate', applyHashRoute);
    return () => {
      window.removeEventListener('hashchange', applyHashRoute);
      window.removeEventListener('popstate', applyHashRoute);
    };
  }, []);

  useEffect(() => {
    if (currentPage === 'Admin') return;

    const nextPath = buildRoutePath({
      page: currentPage,
      selectedService,
      selectedShopProduct,
      isCheckout,
      contactSection,
      slug: landingPageSlug || window.__landingPageSlug
    });

    const currentUrl = `${normalizePathname(window.location.pathname)}${window.location.search || ''}`;
    if (currentUrl !== nextPath) {
      window.history.pushState({}, document.title, nextPath);
    }

    const pageTitle = getPageTitle({ page: currentPage, selectedService, selectedShopProduct, isCheckout });
    document.title = `Adroit Design | ${pageTitle}`;

    trackPageView({ pagePath: nextPath, pageTitle });
  }, [currentPage, selectedService, selectedShopProduct, isCheckout, contactSection, landingPageSlug]);

  // Check URL for Admin Access on initial mount
  const adminCheckRef = useRef(true);
  useEffect(() => {
    if (adminCheckRef.current) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'admin') {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrentPage('Admin');
        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      adminCheckRef.current = false;
    }
  }, []);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    setSelectedPost(null);
    setSelectedShopProduct(null);
    setIsCheckout(false);
    setContactSection('enquiry');

    if (page === 'Services') {
      setSelectedService(null);
      return;
    }

    setSelectedService(null);
  };

  const handleServiceSelectFromMenu = (service) => {
    setCurrentPage('Services');
    setSelectedService(service);
  };

  const handleStartProjectFromService = () => {
    setSelectedService(null);
    setCurrentPage('Contact Us');
    setContactSection('enquiry');
  };

  const handleScheduleCallFromService = () => {
    setSelectedService(null);
    setCurrentPage('Contact Us');
    setContactSection('enquiry');
  };

  const openDesktopServicesMenu = () => {
    if (servicesMenuCloseTimeoutRef.current) {
      clearTimeout(servicesMenuCloseTimeoutRef.current);
      servicesMenuCloseTimeoutRef.current = null;
    }
    setIsDesktopServicesOpen(true);
  };

  const closeDesktopServicesMenuWithDelay = () => {
    if (servicesMenuCloseTimeoutRef.current) {
      clearTimeout(servicesMenuCloseTimeoutRef.current);
    }
    servicesMenuCloseTimeoutRef.current = setTimeout(() => {
      setIsDesktopServicesOpen(false);
      servicesMenuCloseTimeoutRef.current = null;
    }, 180);
  };

  useEffect(() => {
    return () => {
      if (servicesMenuCloseTimeoutRef.current) {
        clearTimeout(servicesMenuCloseTimeoutRef.current);
      }
    };
  }, []);

  // Handle Admin Routing
  if (currentPage === 'Admin') {
    if (!isAdminLoggedIn) {
      return <Suspense fallback={<PageLoader />}><Login onLogin={setIsAdminLoggedIn} /></Suspense>;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <AdminLayout
          currentPage={adminPage}
          onNavigate={setAdminPage}
          onLogout={() => { setIsAdminLoggedIn(false); }}
        >
          {adminPage === 'dashboard' && <Dashboard onNavigate={setAdminPage} />}
          {adminPage === 'projects' && <ProjectManager />}
          {adminPage === 'blog' && <BlogManager />}
          {adminPage === 'inquiries' && <Inquiries />}
          {adminPage === 'shop-products' && <ProductManager />}
          {adminPage === 'shop-orders' && <OrderManager />}
          {adminPage === 'landing-pages' && <LandingPagesManager onNavigate={setAdminPage} />}
          {adminPage === 'lp-leads' && <LandingPageLeads />}
          {adminPage.startsWith('lp-editor-') && <LandingPageEditor pageId={adminPage.replace('lp-editor-', '')} onNavigate={setAdminPage} />}
        </AdminLayout>
      </Suspense>
    );
  }

  return (
    <div className="font-sans bg-[#f4f4f4] min-h-screen w-full overflow-x-hidden selection:bg-[#C5A059] selection:text-white text-stone-900">
      <style>{`
        .font-sans { font-family: 'Montserrat', sans-serif; }
        .font-logo { font-family: 'Michroma', sans-serif; }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* Intro Loader */}
      <AnimatePresence>
        {loading && <Preloader setLoading={setLoading} />}
      </AnimatePresence>



      {/* Header - Always dark blur */}
      {currentPage !== 'LandingPage' && (
      <motion.header
        className={`fixed top-0 w-full z-30 transition-all duration-500 border-b ${scrolled
          ? "bg-[#050505]/95 backdrop-blur-2xl border-white/10 py-3 md:py-4 shadow-2xl"
          : "bg-[#050505]/75 backdrop-blur-xl border-white/5 py-4 md:py-5"
          } ${isNavOpen ? "opacity-0 pointer-events-none" : "opacity-100"}`}
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0 }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 flex items-center justify-between gap-2 sm:gap-4 md:gap-12">

          {/* Logo - Left Anchor */}
          <div
            onClick={() => setCurrentPage('Home')}
            className="flex-shrink-0 cursor-pointer group min-w-0"
          >
            <div className="flex flex-col">
              <div className="text-base sm:text-xl md:text-2xl font-logo tracking-[0.12em] sm:tracking-[0.15em] font-bold text-white group-hover:text-[#C5A059] transition-colors duration-300 uppercase whitespace-nowrap">
                ADROIT DESIGN
              </div>
            </div>
          </div>

          {/* Center Navigation - Primary Pages */}
          <nav className="hidden lg:flex items-center gap-10">
            <span
              onClick={() => setCurrentPage('Profile')}
              className="text-xs font-medium tracking-[0.15em] uppercase cursor-pointer text-white/70 hover:text-white transition-colors duration-300"
            >
              Profile
            </span>
            <div
              className="relative"
              onMouseEnter={openDesktopServicesMenu}
              onMouseLeave={closeDesktopServicesMenuWithDelay}
            >
              <span
                onClick={() => handlePageChange('Services')}
                className="text-xs font-medium tracking-[0.15em] uppercase cursor-pointer text-white/70 hover:text-white transition-colors duration-300"
              >
                Services
              </span>

              {isDesktopServicesOpen && (
                <div
                  className="absolute top-full left-1/2 -translate-x-1/2 pt-2 w-80"
                  onMouseEnter={openDesktopServicesMenu}
                  onMouseLeave={closeDesktopServicesMenuWithDelay}
                >
                  <div className="bg-black/95 border border-white/10 backdrop-blur-md p-3 shadow-2xl">
                    <button
                      type="button"
                      onClick={() => {
                        handlePageChange('Services');
                        setIsDesktopServicesOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-[10px] tracking-[0.2em] uppercase text-white/70 hover:text-[#C5A059] hover:bg-white/5 transition-colors"
                    >
                    </button>
                    <div className="h-px bg-white/10 my-2" />
                    {SERVICES_QUICK_ACCESS.map((service) => (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => {
                          handleServiceSelectFromMenu(service);
                          setIsDesktopServicesOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 text-[11px] tracking-[0.12em] uppercase text-white/60 hover:text-[#C5A059] hover:bg-white/5 transition-colors"
                      >
                        {service.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <span
              onClick={() => setCurrentPage('Projects')}
              className="text-xs font-medium tracking-[0.15em] uppercase cursor-pointer text-white/70 hover:text-white transition-colors duration-300"
            >
              Projects
            </span>
            <span
              onClick={() => setCurrentPage('Insights')}
              className="text-xs font-medium tracking-[0.15em] uppercase cursor-pointer text-white/70 hover:text-white transition-colors duration-300"
            >
              Insights
            </span>
            <span
              onClick={() => setCurrentPage('Shop')}
              className="text-xs font-medium tracking-[0.15em] uppercase cursor-pointer text-white/70 hover:text-white transition-colors duration-300"
            >
              Shop
            </span>
            <span
              onClick={() => setCurrentPage('Careers')}
              className="text-xs font-medium tracking-[0.15em] uppercase cursor-pointer text-white/70 hover:text-white transition-colors duration-300"
            >
              Careers
            </span>
            <span
              onClick={() => setCurrentPage('Contact Us')}
              className="text-xs font-medium tracking-[0.15em] uppercase cursor-pointer text-white/70 hover:text-white transition-colors duration-300"
            >
              Contact
            </span>
          </nav>

          <div className="flex items-center gap-3 sm:gap-6 md:gap-8 ml-auto flex-shrink-0">

            {/* Cart Button */}
            {currentPage === 'Shop' && (
              <button
                onClick={() => setCartOpen(true)}
                className="relative flex items-center justify-center w-10 h-10 text-white hover:text-[#C5A059] transition-colors duration-300 group mr-2 md:mr-4"
                aria-label="Open cart"
              >
                <ShoppingBag className="w-5 h-5 group-hover:scale-110 transition-transform duration-300" strokeWidth={1.5} />
                {itemCount > 0 && (
                  <span className="absolute top-1 right-0 bg-[#C5A059] text-black text-[9px] font-bold px-1.5 py-0.5 rounded-full min-w-[16px] text-center border-2 border-[#0a0a0a]">
                    {itemCount}
                  </span>
                )}
              </button>
            )}

            {/* Menu Button - Icon Only */}
            <button
              onClick={() => setIsNavOpen(true)}
              className="flex items-center justify-center w-10 h-10 text-white hover:text-[#C5A059] transition-colors duration-300 group"
              aria-label="Open navigation menu"
            >
              <Menu className="w-6 h-6 group-hover:scale-110 transition-transform duration-300" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </motion.header>
      )}

      <Navigation
        isOpen={isNavOpen}
        setIsOpen={setIsNavOpen}
        setPage={handlePageChange}
        onServiceSelect={handleServiceSelectFromMenu}
      />

      <Suspense fallback={<PageLoader />}>
        <main>
          {currentPage === 'Home' && <Home setPage={setCurrentPage} />}
          {currentPage === 'Projects' && <ProjectsPage initialDivision={projectDivision} onDivisionUsed={() => setProjectDivision(null)} />}
          {currentPage === 'Services' && (
            selectedService ? (
              <ServiceDetailPage
                service={selectedService}
                onBack={() => setSelectedService(null)}
                onStartProject={handleStartProjectFromService}
                onScheduleCall={handleScheduleCallFromService}
              />
            ) : (
              <ServicesPage onServiceClick={setSelectedService} />
            )
          )}
          {currentPage === 'Insights' && (
            selectedPost ? (
              <BlogPost post={selectedPost} onBack={() => setSelectedPost(null)} />
            ) : (
              <BlogPage onReadMore={(post) => setSelectedPost(post)} />
            )
          )}
          {currentPage === 'Profile' && <AboutPage />}
          {currentPage === 'Contact Us' && <ContactPage initialSection={contactSection} />}
          {currentPage === 'Contact Thanks' && <ContactThanksPage />}
          {currentPage === 'Careers' && <CareersPage />}
          {currentPage === 'LandingPage' && <LandingPageRenderer slug={landingPageSlug} />}
          {currentPage === 'Shop' && (
            isCheckout ? (
              <CheckoutPage onBack={() => setIsCheckout(false)} />
            ) : selectedShopProduct ? (
              <ProductDetail product={selectedShopProduct} onBack={() => setSelectedShopProduct(null)} />
            ) : (
              <ShopPage onViewProduct={setSelectedShopProduct} />
            )
          )}
        </main>
      </Suspense>

      <CartDrawer onCheckout={() => { setIsCheckout(true); setCurrentPage('Shop'); }} />
      {currentPage !== 'LandingPage' && (
        <>
          <Suspense fallback={null}><AIChatbot setPage={setCurrentPage} /></Suspense>
          <Footer setPage={handlePageChange} setProjectDivision={setProjectDivision} />
        </>
      )}
    </div>
  );
};

export default App;
